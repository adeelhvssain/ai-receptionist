import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import type { BookingStatus, BookingVerificationPurpose } from "@prisma/client";
import { z } from "zod";

import type { BusinessProfile } from "@/lib/businessProfile";
import {
  prismaBookingRepository,
  type BookingRepository,
} from "@/server/bookings/bookingRepository";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaBookingVerificationRepository,
  type BookingVerificationRepository,
} from "@/server/voice/bookingVerificationRepository";
import {
  createTwilioSmsSender,
  getTwilioSmsConfigFromEnv,
  type SmsSender,
} from "@/server/notifications/twilioSmsClient";

type BookingVerificationEnv = Record<string, string | undefined>;

export type BookingVerificationConfig = {
  hashingSecret: string;
  codeTtlSeconds: number;
  tokenTtlSeconds: number;
  maxAttempts: number;
};

const requestVerificationPayloadSchema = z.object({
  bookingId: z.string().min(1),
  purpose: z.enum(["amend", "cancel"]),
});

const verifyBookingPayloadSchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/),
});

const consumeVerificationPayloadSchema = z.object({
  bookingId: z.string().min(1),
  purpose: z.enum(["amend", "cancel"]),
  verificationToken: z.string().min(20),
});

const activeBookingStatuses = new Set<BookingStatus>([
  "confirmed",
  "pending_approval",
  "needs_follow_up",
]);

export type BookingVerificationErrorCode =
  | "booking_verification_unavailable"
  | "booking_verification_not_found"
  | "booking_verification_not_allowed"
  | "booking_verification_expired"
  | "booking_verification_invalid_code"
  | "booking_verification_attempts_exceeded"
  | "booking_verification_delivery_failed"
  | "booking_verification_required";

export class BookingVerificationError extends Error {
  constructor(
    readonly code: BookingVerificationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BookingVerificationError";
  }
}

type RequestBookingVerificationDependencies = {
  repository: BookingVerificationRepository;
  bookingRepository: BookingRepository;
  smsSender: SmsSender;
  config: BookingVerificationConfig;
  businessProfile: BusinessProfile;
  now: () => Date;
  generateCode: () => string;
  generateSalt: () => string;
};

type VerifyBookingDependencies = {
  repository: BookingVerificationRepository;
  config: BookingVerificationConfig;
  businessProfile: BusinessProfile;
  now: () => Date;
  generateToken: () => string;
};

type ConsumeBookingVerificationDependencies = {
  repository: BookingVerificationRepository;
  businessProfile: BusinessProfile;
  now: () => Date;
};

export function getBookingVerificationConfigFromEnv(
  env: BookingVerificationEnv = process.env,
): BookingVerificationConfig | null {
  const hashingSecret = env.BOOKING_VERIFICATION_SECRET;

  if (!hashingSecret) {
    return null;
  }

  return {
    hashingSecret,
    codeTtlSeconds: readPositiveInteger(env.BOOKING_VERIFICATION_CODE_TTL_SECONDS, 300),
    tokenTtlSeconds: readPositiveInteger(env.BOOKING_VERIFICATION_TOKEN_TTL_SECONDS, 600),
    maxAttempts: readPositiveInteger(env.BOOKING_VERIFICATION_MAX_ATTEMPTS, 5),
  };
}

export async function requestBookingVerification(
  payload: unknown,
  dependencies: RequestBookingVerificationDependencies = defaultRequestDependencies(),
) {
  const parsedPayload = requestVerificationPayloadSchema.parse(payload);
  const now = dependencies.now();
  const booking = await dependencies.bookingRepository.getById({
    businessId: dependencies.businessProfile.id,
    bookingId: parsedPayload.bookingId,
  });

  if (!booking) {
    throw new BookingVerificationError("booking_verification_not_found", "Booking was not found");
  }

  if (!activeBookingStatuses.has(booking.status)) {
    throw new BookingVerificationError(
      "booking_verification_not_allowed",
      "Only active bookings can be verified",
    );
  }

  if (booking.partySize > dependencies.businessProfile.bookingPolicy.largePartyThreshold) {
    throw new BookingVerificationError(
      "booking_verification_not_allowed",
      "Large-party bookings require staff assistance",
    );
  }

  const code = dependencies.generateCode();
  const codeSalt = dependencies.generateSalt();
  const expiresAt = new Date(now.getTime() + dependencies.config.codeTtlSeconds * 1000);
  const purpose = parsedPayload.purpose as BookingVerificationPurpose;

  await dependencies.repository.invalidateActive({
    businessId: dependencies.businessProfile.id,
    bookingId: booking.id,
    purpose,
    now,
  });

  const challenge = await dependencies.repository.create({
    businessId: dependencies.businessProfile.id,
    bookingId: booking.id,
    purpose,
    phoneNumber: booking.customer.phoneNumber,
    codeHash: hashCode(code, codeSalt, dependencies.config.hashingSecret),
    codeSalt,
    expiresAt,
    maxAttempts: dependencies.config.maxAttempts,
  });

  try {
    await dependencies.smsSender.send({
      toNumber: booking.customer.phoneNumber,
      body: `${dependencies.businessProfile.name} verification code: ${code}. It expires in ${Math.ceil(dependencies.config.codeTtlSeconds / 60)} minutes. Do not share it except with our receptionist.`,
    });
  } catch {
    await dependencies.repository.invalidate({
      challengeId: challenge.id,
      now,
    });
    throw new BookingVerificationError(
      "booking_verification_delivery_failed",
      "The verification code could not be sent",
    );
  }

  return {
    verification: {
      challengeId: challenge.id,
      purpose,
      delivery: "sms" as const,
      maskedPhoneNumber: maskPhoneNumber(booking.customer.phoneNumber),
      expiresInSeconds: dependencies.config.codeTtlSeconds,
    },
  };
}

export async function verifyBookingVerification(
  payload: unknown,
  dependencies: VerifyBookingDependencies = defaultVerifyDependencies(),
) {
  const parsedPayload = verifyBookingPayloadSchema.parse(payload);
  const now = dependencies.now();
  const challenge = await dependencies.repository.getById({
    businessId: dependencies.businessProfile.id,
    challengeId: parsedPayload.challengeId,
  });

  if (!challenge || challenge.consumedAt || challenge.verifiedAt) {
    throw new BookingVerificationError(
      "booking_verification_not_found",
      "Verification challenge was not found",
    );
  }

  if (challenge.expiresAt <= now) {
    throw new BookingVerificationError(
      "booking_verification_expired",
      "Verification code has expired",
    );
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    throw new BookingVerificationError(
      "booking_verification_attempts_exceeded",
      "Too many incorrect verification attempts",
    );
  }

  const expectedHash = hashCode(
    parsedPayload.code,
    challenge.codeSalt,
    dependencies.config.hashingSecret,
  );

  if (!constantTimeEqual(expectedHash, challenge.codeHash)) {
    const updatedChallenge = await dependencies.repository.incrementAttempts({
      challengeId: challenge.id,
    });
    const attemptsExceeded = updatedChallenge.attempts >= updatedChallenge.maxAttempts;

    throw new BookingVerificationError(
      attemptsExceeded
        ? "booking_verification_attempts_exceeded"
        : "booking_verification_invalid_code",
      attemptsExceeded
        ? "Too many incorrect verification attempts"
        : "Verification code is incorrect",
    );
  }

  const verificationToken = dependencies.generateToken();
  const tokenExpiresAt = new Date(now.getTime() + dependencies.config.tokenTtlSeconds * 1000);

  await dependencies.repository.markVerified({
    challengeId: challenge.id,
    verifiedAt: now,
    tokenHash: hashToken(verificationToken),
    tokenExpiresAt,
  });

  return {
    verification: {
      bookingId: challenge.bookingId,
      purpose: challenge.purpose,
      verificationToken,
      expiresInSeconds: dependencies.config.tokenTtlSeconds,
    },
  };
}

export async function consumeBookingVerification(
  payload: unknown,
  dependencies: ConsumeBookingVerificationDependencies = defaultConsumeDependencies(),
): Promise<void> {
  const parsedPayload = consumeVerificationPayloadSchema.parse(payload);
  const consumed = await dependencies.repository.consumeVerifiedToken({
    businessId: dependencies.businessProfile.id,
    bookingId: parsedPayload.bookingId,
    purpose: parsedPayload.purpose as BookingVerificationPurpose,
    tokenHash: hashToken(parsedPayload.verificationToken),
    now: dependencies.now(),
  });

  if (!consumed) {
    throw new BookingVerificationError(
      "booking_verification_required",
      "A valid booking verification is required",
    );
  }
}

function defaultRequestDependencies(): RequestBookingVerificationDependencies {
  const config = getBookingVerificationConfigFromEnv();
  const smsConfig = getTwilioSmsConfigFromEnv();

  if (!config || !smsConfig) {
    throw new BookingVerificationError(
      "booking_verification_unavailable",
      "Booking verification is not configured",
    );
  }

  return {
    repository: prismaBookingVerificationRepository,
    bookingRepository: prismaBookingRepository,
    smsSender: createTwilioSmsSender(smsConfig),
    config,
    businessProfile: getBusinessProfileFromEnv(),
    now: () => new Date(),
    generateCode: () => randomInt(0, 1_000_000).toString().padStart(6, "0"),
    generateSalt: () => randomBytes(16).toString("hex"),
  };
}

function defaultVerifyDependencies(): VerifyBookingDependencies {
  const config = getBookingVerificationConfigFromEnv();

  if (!config) {
    throw new BookingVerificationError(
      "booking_verification_unavailable",
      "Booking verification is not configured",
    );
  }

  return {
    repository: prismaBookingVerificationRepository,
    config,
    businessProfile: getBusinessProfileFromEnv(),
    now: () => new Date(),
    generateToken: () => randomBytes(32).toString("base64url"),
  };
}

function defaultConsumeDependencies(): ConsumeBookingVerificationDependencies {
  return {
    repository: prismaBookingVerificationRepository,
    businessProfile: getBusinessProfileFromEnv(),
    now: () => new Date(),
  };
}

function hashCode(code: string, salt: string, secret: string): string {
  return createHmac("sha256", secret).update(`${salt}:${code}`).digest("hex");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function maskPhoneNumber(phoneNumber: string): string {
  const visibleDigits = phoneNumber.replace(/\D/g, "").slice(-4);
  return visibleDigits ? `ending ${visibleDigits}` : "the phone number on the booking";
}

function readPositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
