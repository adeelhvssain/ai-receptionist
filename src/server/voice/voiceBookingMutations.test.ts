import { describe, expect, it, vi } from "vitest";

import { amendBooking } from "@/server/bookings/amendBooking";
import { cancelBooking } from "@/server/bookings/cancelBooking";
import { createBookingPayload } from "@/server/bookings/createBooking";
import {
  consumeBookingVerification,
  requestBookingVerification,
  verifyBookingVerification,
} from "@/server/voice/bookingVerification";

import {
  amendVoiceBooking,
  cancelVoiceBooking,
  createVoiceBooking,
  requestVoiceBookingVerification,
  verifyVoiceBooking,
} from "./voiceTools";

vi.mock("@/server/bookings/amendBooking", () => ({ amendBooking: vi.fn() }));
vi.mock("@/server/bookings/cancelBooking", () => ({ cancelBooking: vi.fn() }));
vi.mock("@/server/bookings/createBooking", () => ({ createBookingPayload: vi.fn() }));
vi.mock("@/server/voice/bookingVerification", () => ({
  consumeBookingVerification: vi.fn(),
  requestBookingVerification: vi.fn(),
  verifyBookingVerification: vi.fn(),
}));

const mockedAmendBooking = vi.mocked(amendBooking);
const mockedCancelBooking = vi.mocked(cancelBooking);
const mockedCreateBooking = vi.mocked(createBookingPayload);
const mockedConsumeVerification = vi.mocked(consumeBookingVerification);
const mockedRequestVerification = vi.mocked(requestBookingVerification);
const mockedVerifyVerification = vi.mocked(verifyBookingVerification);

function adminMutationResponse(status: "confirmed" | "cancelled") {
  return {
    business: {
      id: "purple-olive-liverpool",
      name: "Purple Olive Liverpool",
      timeZone: "Europe/London",
    },
    booking: {
      id: "booking_123",
      startsAt: "2026-07-20T18:30:00.000Z",
      businessDate: "2026-07-20",
      partySize: 4,
      status,
      approvalReasons: [],
      notes: null,
      createdAt: "2026-07-18T12:00:00.000Z",
      customer: {
        id: "customer_123",
        name: "Adeel",
        phoneNumber: "+447700900123",
      },
    },
  };
}

describe("voice booking mutation orchestration", () => {
  it("removes internal identifiers from create responses", async () => {
    mockedCreateBooking.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      customer: {
        id: "customer_123",
        name: "Adeel",
        phoneNumber: "+447700900123",
      },
      booking: {
        id: "booking_123",
        startsAt: "2026-07-20T18:30:00.000Z",
        businessDate: "2026-07-20",
        partySize: 4,
        status: "confirmed",
        decision: "auto_confirm",
        approvalReasons: [],
        tableDurationMinutes: 90,
        notes: null,
        createdAt: "2026-07-18T12:00:00.000Z",
      },
    });

    const response = await createVoiceBooking({ customerName: "Adeel" });

    expect(response).not.toHaveProperty("customer");
    expect(response.booking).not.toHaveProperty("id");
    expect(response.booking.status).toBe("confirmed");
  });

  it("delegates verification request and code verification", async () => {
    mockedRequestVerification.mockResolvedValueOnce({
      verification: {
        challengeId: "challenge_123",
        purpose: "amend",
        delivery: "sms",
        maskedPhoneNumber: "ending 0123",
        expiresInSeconds: 300,
      },
    });
    mockedVerifyVerification.mockResolvedValueOnce({
      verification: {
        bookingId: "booking_123",
        purpose: "amend",
        verificationToken: "verification-token-1234567890",
        expiresInSeconds: 600,
      },
    });

    await expect(
      requestVoiceBookingVerification({ bookingId: "booking_123", purpose: "amend" }),
    ).resolves.toMatchObject({ verification: { challengeId: "challenge_123" } });
    await expect(
      verifyVoiceBooking({ challengeId: "challenge_123", code: "123456" }),
    ).resolves.toMatchObject({ verification: { purpose: "amend" } });
  });

  it("consumes an amend token and removes internal response fields", async () => {
    mockedConsumeVerification.mockResolvedValueOnce(undefined);
    mockedAmendBooking.mockResolvedValueOnce(adminMutationResponse("confirmed"));

    const response = await amendVoiceBooking("booking_123", "verification-token-1234567890", {
      startsAt: "2026-07-20T18:30:00.000Z",
      partySize: 4,
    });

    expect(mockedConsumeVerification).toHaveBeenCalledWith({
      bookingId: "booking_123",
      purpose: "amend",
      verificationToken: "verification-token-1234567890",
    });
    expect(response.booking).not.toHaveProperty("id");
    expect(response.booking).not.toHaveProperty("customer");
  });

  it("consumes a cancellation-scoped token before cancellation", async () => {
    mockedConsumeVerification.mockResolvedValueOnce(undefined);
    mockedCancelBooking.mockResolvedValueOnce(adminMutationResponse("cancelled"));

    const response = await cancelVoiceBooking("booking_123", "verification-token-1234567890");

    expect(mockedConsumeVerification).toHaveBeenCalledWith({
      bookingId: "booking_123",
      purpose: "cancel",
      verificationToken: "verification-token-1234567890",
    });
    expect(response.booking.status).toBe("cancelled");
  });
});
