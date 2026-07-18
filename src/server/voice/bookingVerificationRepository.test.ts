import type { BookingVerificationPurpose } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

const prismaMocks = vi.hoisted(() => ({
  updateMany: vi.fn(),
  create: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    bookingVerification: prismaMocks,
  },
}));

import { prismaBookingVerificationRepository } from "./bookingVerificationRepository";

function verificationRecord() {
  return {
    id: "challenge_123",
    businessId: "purple-olive-liverpool",
    bookingId: "booking_123",
    purpose: "amend" as BookingVerificationPurpose,
    phoneNumber: "+447700900123",
    codeHash: "code-hash",
    codeSalt: "code-salt",
    expiresAt: new Date("2026-07-18T12:05:00.000Z"),
    attempts: 0,
    maxAttempts: 5,
    verifiedAt: null,
    tokenHash: null,
    tokenExpiresAt: null,
    consumedAt: null,
    createdAt: new Date("2026-07-18T12:00:00.000Z"),
  };
}

describe("prismaBookingVerificationRepository", () => {
  it("persists, reads, updates, invalidates, and consumes challenges", async () => {
    const record = verificationRecord();
    prismaMocks.updateMany
      .mockResolvedValueOnce({ count: 2 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    prismaMocks.create.mockResolvedValueOnce(record);
    prismaMocks.findFirst.mockResolvedValueOnce(record);
    prismaMocks.update
      .mockResolvedValueOnce({ ...record, attempts: 1 })
      .mockResolvedValueOnce({ ...record, verifiedAt: new Date() })
      .mockResolvedValueOnce({ ...record, consumedAt: new Date() });
    const now = new Date("2026-07-18T12:00:00.000Z");

    await prismaBookingVerificationRepository.invalidateActive({
      businessId: record.businessId,
      bookingId: record.bookingId,
      purpose: record.purpose,
      now,
    });
    await expect(
      prismaBookingVerificationRepository.create({
        businessId: record.businessId,
        bookingId: record.bookingId,
        purpose: record.purpose,
        phoneNumber: record.phoneNumber,
        codeHash: record.codeHash,
        codeSalt: record.codeSalt,
        expiresAt: record.expiresAt,
        maxAttempts: record.maxAttempts,
      }),
    ).resolves.toEqual(record);
    await expect(
      prismaBookingVerificationRepository.getById({
        businessId: record.businessId,
        challengeId: record.id,
      }),
    ).resolves.toEqual(record);
    await expect(
      prismaBookingVerificationRepository.incrementAttempts({ challengeId: record.id }),
    ).resolves.toMatchObject({ attempts: 1 });
    await expect(
      prismaBookingVerificationRepository.markVerified({
        challengeId: record.id,
        verifiedAt: now,
        tokenHash: "token-hash",
        tokenExpiresAt: new Date("2026-07-18T12:10:00.000Z"),
      }),
    ).resolves.toMatchObject({ verifiedAt: expect.any(Date) });
    await prismaBookingVerificationRepository.invalidate({ challengeId: record.id, now });
    await expect(
      prismaBookingVerificationRepository.consumeVerifiedToken({
        businessId: record.businessId,
        bookingId: record.bookingId,
        purpose: record.purpose,
        tokenHash: "token-hash",
        now,
      }),
    ).resolves.toBe(true);
    await expect(
      prismaBookingVerificationRepository.consumeVerifiedToken({
        businessId: record.businessId,
        bookingId: record.bookingId,
        purpose: record.purpose,
        tokenHash: "wrong-token-hash",
        now,
      }),
    ).resolves.toBe(false);

    expect(prismaMocks.create).toHaveBeenCalledOnce();
    expect(prismaMocks.findFirst).toHaveBeenCalledOnce();
    expect(prismaMocks.update).toHaveBeenCalledTimes(3);
  });
});
