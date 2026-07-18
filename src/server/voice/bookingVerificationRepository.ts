import type { BookingVerificationPurpose } from "@prisma/client";

import { prisma } from "@/server/prisma";

export type BookingVerificationRecord = {
  id: string;
  businessId: string;
  bookingId: string;
  purpose: BookingVerificationPurpose;
  phoneNumber: string;
  codeHash: string;
  codeSalt: string;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  verifiedAt: Date | null;
  tokenHash: string | null;
  tokenExpiresAt: Date | null;
  consumedAt: Date | null;
  createdAt: Date;
};

export type BookingVerificationRepository = {
  invalidateActive(input: {
    businessId: string;
    bookingId: string;
    purpose: BookingVerificationPurpose;
    now: Date;
  }): Promise<void>;
  create(input: {
    businessId: string;
    bookingId: string;
    purpose: BookingVerificationPurpose;
    phoneNumber: string;
    codeHash: string;
    codeSalt: string;
    expiresAt: Date;
    maxAttempts: number;
  }): Promise<BookingVerificationRecord>;
  getById(input: {
    businessId: string;
    challengeId: string;
  }): Promise<BookingVerificationRecord | null>;
  incrementAttempts(input: { challengeId: string }): Promise<BookingVerificationRecord>;
  markVerified(input: {
    challengeId: string;
    verifiedAt: Date;
    tokenHash: string;
    tokenExpiresAt: Date;
  }): Promise<BookingVerificationRecord>;
  invalidate(input: { challengeId: string; now: Date }): Promise<void>;
  consumeVerifiedToken(input: {
    businessId: string;
    bookingId: string;
    purpose: BookingVerificationPurpose;
    tokenHash: string;
    now: Date;
  }): Promise<boolean>;
};

const bookingVerificationSelect = {
  id: true,
  businessId: true,
  bookingId: true,
  purpose: true,
  phoneNumber: true,
  codeHash: true,
  codeSalt: true,
  expiresAt: true,
  attempts: true,
  maxAttempts: true,
  verifiedAt: true,
  tokenHash: true,
  tokenExpiresAt: true,
  consumedAt: true,
  createdAt: true,
} as const;

export const prismaBookingVerificationRepository: BookingVerificationRepository = {
  async invalidateActive(input) {
    await prisma.bookingVerification.updateMany({
      where: {
        businessId: input.businessId,
        bookingId: input.bookingId,
        purpose: input.purpose,
        consumedAt: null,
      },
      data: {
        consumedAt: input.now,
      },
    });
  },

  async create(input) {
    return prisma.bookingVerification.create({
      data: input,
      select: bookingVerificationSelect,
    });
  },

  async getById(input) {
    return prisma.bookingVerification.findFirst({
      where: {
        id: input.challengeId,
        businessId: input.businessId,
      },
      select: bookingVerificationSelect,
    });
  },

  async incrementAttempts(input) {
    return prisma.bookingVerification.update({
      where: {
        id: input.challengeId,
      },
      data: {
        attempts: {
          increment: 1,
        },
      },
      select: bookingVerificationSelect,
    });
  },

  async markVerified(input) {
    return prisma.bookingVerification.update({
      where: {
        id: input.challengeId,
      },
      data: {
        verifiedAt: input.verifiedAt,
        tokenHash: input.tokenHash,
        tokenExpiresAt: input.tokenExpiresAt,
      },
      select: bookingVerificationSelect,
    });
  },

  async invalidate(input) {
    await prisma.bookingVerification.update({
      where: {
        id: input.challengeId,
      },
      data: {
        consumedAt: input.now,
      },
    });
  },

  async consumeVerifiedToken(input) {
    const result = await prisma.bookingVerification.updateMany({
      where: {
        businessId: input.businessId,
        bookingId: input.bookingId,
        purpose: input.purpose,
        tokenHash: input.tokenHash,
        verifiedAt: {
          not: null,
        },
        tokenExpiresAt: {
          gt: input.now,
        },
        consumedAt: null,
      },
      data: {
        consumedAt: input.now,
      },
    });

    return result.count === 1;
  },
};
