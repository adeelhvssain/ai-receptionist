import type { BookingVerificationPurpose } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { BookingRepository, ListedBooking } from "@/server/bookings/bookingRepository";
import type { SmsSender } from "@/server/notifications/twilioSmsClient";
import type {
  BookingVerificationRecord,
  BookingVerificationRepository,
} from "@/server/voice/bookingVerificationRepository";

import {
  BookingVerificationError,
  consumeBookingVerification,
  getBookingVerificationConfigFromEnv,
  requestBookingVerification,
  verifyBookingVerification,
} from "./bookingVerification";

function makeBooking(overrides: Partial<ListedBooking> = {}): ListedBooking {
  return {
    id: "booking_123",
    customerId: "customer_123",
    businessId: purpleOliveBusinessProfile.id,
    startsAt: new Date("2026-07-20T18:30:00.000Z"),
    businessDate: "2026-07-20",
    partySize: 4,
    status: "confirmed",
    approvalReasons: [],
    notes: null,
    createdAt: new Date("2026-07-18T12:00:00.000Z"),
    customer: {
      id: "customer_123",
      name: "Adeel",
      phoneNumber: "+447700900123",
    },
    ...overrides,
  };
}

function createHarness(
  options: {
    booking?: ListedBooking | null;
    maxAttempts?: number;
    smsFailure?: boolean;
  } = {},
) {
  let now = new Date("2026-07-18T12:00:00.000Z");
  let challenge: BookingVerificationRecord | null = null;
  const sentMessages: Array<{ toNumber: string; body: string }> = [];
  const booking = options.booking === undefined ? makeBooking() : options.booking;
  const config = {
    hashingSecret: "verification-secret",
    codeTtlSeconds: 300,
    tokenTtlSeconds: 600,
    maxAttempts: options.maxAttempts ?? 5,
  };
  const repository: BookingVerificationRepository = {
    async invalidateActive(input) {
      if (challenge && !challenge.consumedAt) {
        challenge = { ...challenge, consumedAt: input.now };
      }
    },
    async create(input) {
      challenge = {
        id: "challenge_123",
        ...input,
        attempts: 0,
        verifiedAt: null,
        tokenHash: null,
        tokenExpiresAt: null,
        consumedAt: null,
        createdAt: now,
      };
      return challenge;
    },
    async getById(input) {
      return challenge?.id === input.challengeId && challenge.businessId === input.businessId
        ? challenge
        : null;
    },
    async incrementAttempts() {
      if (!challenge) throw new Error("Missing challenge");
      challenge = { ...challenge, attempts: challenge.attempts + 1 };
      return challenge;
    },
    async markVerified(input) {
      if (!challenge) throw new Error("Missing challenge");
      challenge = {
        ...challenge,
        verifiedAt: input.verifiedAt,
        tokenHash: input.tokenHash,
        tokenExpiresAt: input.tokenExpiresAt,
      };
      return challenge;
    },
    async invalidate(input) {
      if (challenge) challenge = { ...challenge, consumedAt: input.now };
    },
    async consumeVerifiedToken(input) {
      if (
        !challenge ||
        challenge.businessId !== input.businessId ||
        challenge.bookingId !== input.bookingId ||
        challenge.purpose !== input.purpose ||
        challenge.tokenHash !== input.tokenHash ||
        !challenge.verifiedAt ||
        !challenge.tokenExpiresAt ||
        challenge.tokenExpiresAt <= input.now ||
        challenge.consumedAt
      ) {
        return false;
      }

      challenge = { ...challenge, consumedAt: input.now };
      return true;
    },
  };
  const bookingRepository: BookingRepository = {
    async getById() {
      return booking;
    },
    async create() {
      throw new Error("create is not used");
    },
    async listByBusinessDate() {
      throw new Error("listByBusinessDate is not used");
    },
    async updateDetails() {
      throw new Error("updateDetails is not used");
    },
    async updateStatus() {
      throw new Error("updateStatus is not used");
    },
  };
  const smsSender: SmsSender = {
    async send(input) {
      if (options.smsFailure) throw new Error("Twilio unavailable");
      sentMessages.push(input);
      return { providerMessageId: "SM123" };
    },
  };

  return {
    config,
    repository,
    sentMessages,
    getChallenge: () => challenge,
    setNow: (value: Date) => {
      now = value;
    },
    requestDependencies: {
      repository,
      bookingRepository,
      smsSender,
      config,
      businessProfile: purpleOliveBusinessProfile,
      now: () => now,
      generateCode: () => "123456",
      generateSalt: () => "salt_123",
    },
    verifyDependencies: {
      repository,
      config,
      businessProfile: purpleOliveBusinessProfile,
      now: () => now,
      generateToken: () => "verification-token-1234567890",
    },
    consumeDependencies: {
      repository,
      businessProfile: purpleOliveBusinessProfile,
      now: () => now,
    },
  };
}

async function requestChallenge(
  harness: ReturnType<typeof createHarness>,
  purpose: BookingVerificationPurpose = "amend",
) {
  return requestBookingVerification(
    {
      bookingId: "booking_123",
      purpose,
    },
    harness.requestDependencies,
  );
}

describe("booking verification", () => {
  it("requires a dedicated hashing secret", () => {
    expect(getBookingVerificationConfigFromEnv({})).toBeNull();
    expect(
      getBookingVerificationConfigFromEnv({
        BOOKING_VERIFICATION_SECRET: "secret",
        BOOKING_VERIFICATION_CODE_TTL_SECONDS: "120",
        BOOKING_VERIFICATION_TOKEN_TTL_SECONDS: "240",
        BOOKING_VERIFICATION_MAX_ATTEMPTS: "3",
      }),
    ).toEqual({
      hashingSecret: "secret",
      codeTtlSeconds: 120,
      tokenTtlSeconds: 240,
      maxAttempts: 3,
    });
    expect(
      getBookingVerificationConfigFromEnv({
        BOOKING_VERIFICATION_SECRET: "secret",
        BOOKING_VERIFICATION_CODE_TTL_SECONDS: "invalid",
        BOOKING_VERIFICATION_TOKEN_TTL_SECONDS: "0",
        BOOKING_VERIFICATION_MAX_ATTEMPTS: "-1",
      }),
    ).toEqual({
      hashingSecret: "secret",
      codeTtlSeconds: 300,
      tokenTtlSeconds: 600,
      maxAttempts: 5,
    });
  });

  it("does not send codes for missing or inactive bookings", async () => {
    const missingHarness = createHarness({ booking: null });
    const inactiveHarness = createHarness({
      booking: makeBooking({ status: "cancelled" }),
    });

    await expect(requestChallenge(missingHarness)).rejects.toMatchObject({
      code: "booking_verification_not_found",
    });
    await expect(requestChallenge(inactiveHarness)).rejects.toMatchObject({
      code: "booking_verification_not_allowed",
    });
    expect(missingHarness.sentMessages).toEqual([]);
    expect(inactiveHarness.sentMessages).toEqual([]);
  });

  it("requires staff assistance for large-party bookings", async () => {
    const harness = createHarness({
      booking: makeBooking({ partySize: 9, approvalReasons: ["large_party"] }),
    });

    await expect(requestChallenge(harness)).rejects.toMatchObject({
      code: "booking_verification_not_allowed",
      message: "Large-party bookings require staff assistance",
    });
    expect(harness.sentMessages).toEqual([]);
  });

  it("sends a code to the stored booking phone without storing plaintext", async () => {
    const harness = createHarness();

    await expect(requestChallenge(harness)).resolves.toEqual({
      verification: {
        challengeId: "challenge_123",
        purpose: "amend",
        delivery: "sms",
        maskedPhoneNumber: "ending 0123",
        expiresInSeconds: 300,
      },
    });
    expect(harness.sentMessages).toEqual([
      {
        toNumber: "+447700900123",
        body: expect.stringContaining("123456"),
      },
    ]);
    expect(harness.getChallenge()?.codeHash).not.toContain("123456");
  });

  it("verifies a code and consumes a scoped token once", async () => {
    const harness = createHarness();
    await requestChallenge(harness, "cancel");

    const result = await verifyBookingVerification(
      {
        challengeId: "challenge_123",
        code: "123456",
      },
      harness.verifyDependencies,
    );

    expect(result.verification).toMatchObject({
      bookingId: "booking_123",
      purpose: "cancel",
      verificationToken: "verification-token-1234567890",
    });

    await expect(
      consumeBookingVerification(
        {
          bookingId: "booking_123",
          purpose: "cancel",
          verificationToken: result.verification.verificationToken,
        },
        harness.consumeDependencies,
      ),
    ).resolves.toBeUndefined();
    await expect(
      consumeBookingVerification(
        {
          bookingId: "booking_123",
          purpose: "cancel",
          verificationToken: result.verification.verificationToken,
        },
        harness.consumeDependencies,
      ),
    ).rejects.toThrow(BookingVerificationError);
  });

  it("locks a challenge after the configured incorrect attempts", async () => {
    const harness = createHarness({ maxAttempts: 2 });
    await requestChallenge(harness);

    await expect(
      verifyBookingVerification(
        { challengeId: "challenge_123", code: "000000" },
        harness.verifyDependencies,
      ),
    ).rejects.toMatchObject({ code: "booking_verification_invalid_code" });
    await expect(
      verifyBookingVerification(
        { challengeId: "challenge_123", code: "000000" },
        harness.verifyDependencies,
      ),
    ).rejects.toMatchObject({ code: "booking_verification_attempts_exceeded" });
  });

  it("rejects expired codes", async () => {
    const harness = createHarness();
    await requestChallenge(harness);
    harness.setNow(new Date("2026-07-18T12:06:00.000Z"));

    await expect(
      verifyBookingVerification(
        { challengeId: "challenge_123", code: "123456" },
        harness.verifyDependencies,
      ),
    ).rejects.toMatchObject({ code: "booking_verification_expired" });
  });

  it("invalidates challenges when SMS delivery fails", async () => {
    const harness = createHarness({ smsFailure: true });

    await expect(requestChallenge(harness)).rejects.toMatchObject({
      code: "booking_verification_delivery_failed",
    });
    expect(harness.getChallenge()?.consumedAt).not.toBeNull();
  });
});
