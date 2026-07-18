import { afterEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { BookingAmendmentError } from "@/server/bookings/amendBooking";
import { BookingCancellationError } from "@/server/bookings/cancelBooking";
import { BookingCreationError } from "@/server/bookings/createBooking";
import { resetRateLimitBucketsForTests } from "@/server/rateLimit";
import { BookingVerificationError } from "@/server/voice/bookingVerification";
import {
  amendVoiceBooking,
  cancelVoiceBooking,
  checkVoiceBooking,
  createVoiceBooking,
  escalateVoiceCall,
  findVoiceBookings,
  requestVoiceBookingVerification,
  verifyVoiceBooking,
} from "@/server/voice/voiceTools";

import { POST as amendBooking } from "./amend-booking/route";
import { POST as cancelBooking } from "./cancel-booking/route";
import { POST as checkBooking } from "./check-booking/route";
import { GET as getContext } from "./context/route";
import { POST as createBooking } from "./create-booking/route";
import { POST as escalate } from "./escalate/route";
import { POST as findBookings } from "./find-bookings/route";
import { POST as requestBookingVerification } from "./request-booking-verification/route";
import { POST as verifyBooking } from "./verify-booking/route";

vi.mock("@/server/voice/voiceTools", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/voice/voiceTools")>();

  return {
    ...original,
    amendVoiceBooking: vi.fn(),
    cancelVoiceBooking: vi.fn(),
    checkVoiceBooking: vi.fn(),
    createVoiceBooking: vi.fn(),
    escalateVoiceCall: vi.fn(),
    findVoiceBookings: vi.fn(),
    requestVoiceBookingVerification: vi.fn(),
    verifyVoiceBooking: vi.fn(),
  };
});

const mockedAmendVoiceBooking = vi.mocked(amendVoiceBooking);
const mockedCancelVoiceBooking = vi.mocked(cancelVoiceBooking);
const mockedCheckVoiceBooking = vi.mocked(checkVoiceBooking);
const mockedCreateVoiceBooking = vi.mocked(createVoiceBooking);
const mockedEscalateVoiceCall = vi.mocked(escalateVoiceCall);
const mockedFindVoiceBookings = vi.mocked(findVoiceBookings);
const mockedRequestVoiceBookingVerification = vi.mocked(requestVoiceBookingVerification);
const mockedVerifyVoiceBooking = vi.mocked(verifyVoiceBooking);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  resetRateLimitBucketsForTests();
});

function voiceRequest(path: string, body?: unknown, token = "voice-secret"): Request {
  return new Request(`http://localhost${path}`, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      authorization: `Bearer ${token}`,
    },
    method: body === undefined ? "GET" : "POST",
  });
}

function bookingResponse(status: "confirmed" | "cancelled" = "confirmed") {
  return {
    business: {
      id: "purple-olive-liverpool",
      name: "Purple Olive Liverpool",
      timeZone: "Europe/London",
    },
    booking: {
      startsAt: "2026-06-08T18:30:00.000Z",
      businessDate: "2026-06-08",
      partySize: 4,
      status,
      approvalReasons: [],
      notes: null,
    },
  };
}

describe("voice API routes", () => {
  it("rejects voice requests when auth is not configured", async () => {
    vi.stubEnv("VOICE_API_SECRET", "");

    const response = await getContext(new Request("http://localhost/api/voice/context"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: "voice_auth_not_configured",
    });
  });

  it("rejects voice requests without a valid bearer token", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");

    const response = await getContext(voiceRequest("/api/voice/context", undefined, "wrong"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: "voice_auth_required",
    });
  });

  it("returns business context for authorized voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");

    const response = await getContext(voiceRequest("/api/voice/context"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      business: {
        name: "Purple Olive Liverpool",
      },
      bookingPolicy: {
        largePartyThreshold: 8,
      },
    });
  });

  it("rate limits excessive voice tool requests", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    vi.stubEnv("RATE_LIMIT_VOICE_TOOLS_LIMIT", "1");

    const firstResponse = await getContext(voiceRequest("/api/voice/context"));
    const secondResponse = await getContext(voiceRequest("/api/voice/context"));

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(429);
    await expect(secondResponse.json()).resolves.toMatchObject({
      error: "rate_limited",
    });
  });

  it("creates bookings through the voice route", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCreateVoiceBooking.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      booking: {
        startsAt: "2026-06-08T18:30:00.000Z",
        businessDate: "2026-06-08",
        partySize: 4,
        status: "confirmed",
        decision: "auto_confirm",
        approvalReasons: [],
        tableDurationMinutes: 90,
        notes: null,
      },
    });
    const payload = {
      customerName: "Adeel",
      startsAt: "2026-06-08T18:30:00.000Z",
      partySize: 4,
      phoneNumber: "+447700900000",
    };

    const response = await createBooking(voiceRequest("/api/voice/create-booking", payload));

    expect(mockedCreateVoiceBooking).toHaveBeenCalledWith(payload);
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        status: "confirmed",
      },
    });
  });

  it("checks booking requests through the voice route", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCheckVoiceBooking.mockReturnValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      booking: {
        decision: "auto_confirm",
        reasons: [],
        tableDurationMinutes: 90,
      },
    });
    const payload = {
      customerName: "Adeel",
      startsAt: "2026-06-08T18:30:00.000Z",
      partySize: 4,
      phoneNumber: "+447700900000",
    };

    const response = await checkBooking(voiceRequest("/api/voice/check-booking", payload));

    expect(mockedCheckVoiceBooking).toHaveBeenCalledWith(payload);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        decision: "auto_confirm",
      },
    });
  });

  it("finds bookings by caller phone number", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedFindVoiceBookings.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      lookup: {
        maskedPhoneNumber: "ending 0000",
        businessDate: null,
        matchCount: 1,
      },
      bookings: [
        {
          ...bookingResponse().booking,
          bookingId: "booking_123",
          status: "confirmed",
        },
      ],
    });
    const payload = {
      phoneNumber: "+447700900000",
    };

    const response = await findBookings(voiceRequest("/api/voice/find-bookings", payload));

    expect(mockedFindVoiceBookings).toHaveBeenCalledWith(payload);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      lookup: {
        matchCount: 1,
      },
    });
  });

  it("requests booking verification through the voice route", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedRequestVoiceBookingVerification.mockResolvedValueOnce({
      verification: {
        challengeId: "challenge_123",
        purpose: "amend",
        delivery: "sms",
        maskedPhoneNumber: "ending 0000",
        expiresInSeconds: 300,
      },
    });
    const payload = {
      bookingId: "booking_123",
      purpose: "amend",
    };

    const response = await requestBookingVerification(
      voiceRequest("/api/voice/request-booking-verification", payload),
    );

    expect(mockedRequestVoiceBookingVerification).toHaveBeenCalledWith(payload);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      verification: {
        challengeId: "challenge_123",
        maskedPhoneNumber: "ending 0000",
      },
    });
  });

  it("verifies booking codes through the voice route", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedVerifyVoiceBooking.mockResolvedValueOnce({
      verification: {
        bookingId: "booking_123",
        purpose: "cancel",
        verificationToken: "verification-token-1234567890",
        expiresInSeconds: 600,
      },
    });
    const payload = {
      challengeId: "challenge_123",
      code: "123456",
    };

    const response = await verifyBooking(voiceRequest("/api/voice/verify-booking", payload));

    expect(mockedVerifyVoiceBooking).toHaveBeenCalledWith(payload);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      verification: {
        purpose: "cancel",
      },
    });
  });

  it("amends bookings through the voice route", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedAmendVoiceBooking.mockResolvedValueOnce(bookingResponse());
    const payload = {
      bookingId: "booking_123",
      verificationToken: "verification-token-1234567890",
      startsAt: "2026-06-08T18:30:00.000Z",
      partySize: 4,
      notes: "Window table",
    };

    const response = await amendBooking(voiceRequest("/api/voice/amend-booking", payload));

    expect(mockedAmendVoiceBooking).toHaveBeenCalledWith(
      "booking_123",
      "verification-token-1234567890",
      {
        startsAt: "2026-06-08T18:30:00.000Z",
        partySize: 4,
        notes: "Window table",
      },
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      booking: { status: "confirmed" },
    });
  });

  it("cancels bookings through the voice route", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCancelVoiceBooking.mockResolvedValueOnce(bookingResponse("cancelled"));

    const response = await cancelBooking(
      voiceRequest("/api/voice/cancel-booking", {
        bookingId: "booking_123",
        verificationToken: "verification-token-1234567890",
      }),
    );

    expect(mockedCancelVoiceBooking).toHaveBeenCalledWith(
      "booking_123",
      "verification-token-1234567890",
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        status: "cancelled",
      },
    });
  });

  it("returns owner handoff details for escalations", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedEscalateVoiceCall.mockReturnValueOnce({
      escalation: {
        required: true,
        reason: "complaint",
        summary: "Customer wants the owner.",
        callerPhoneNumber: "+447700900000",
        ownerPhoneNumber: "+441234567890",
        canTransfer: true,
      },
    });
    const payload = {
      reason: "complaint",
      summary: "Customer wants the owner.",
      callerPhoneNumber: "+447700900000",
    };

    const response = await escalate(voiceRequest("/api/voice/escalate", payload));

    expect(mockedEscalateVoiceCall).toHaveBeenCalledWith(payload);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      escalation: {
        canTransfer: true,
      },
    });
  });

  it("maps booking creation errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCreateVoiceBooking.mockRejectedValueOnce(
      new BookingCreationError("outside_opening_hours", "Outside opening hours"),
    );

    const response = await createBooking(
      voiceRequest("/api/voice/create-booking", {
        customerName: "Adeel",
        startsAt: "2026-06-08T12:00:00.000Z",
        partySize: 4,
        phoneNumber: "+447700900000",
      }),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: "outside_opening_hours",
    });
  });

  it("maps amendment errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedAmendVoiceBooking.mockRejectedValueOnce(
      new BookingAmendmentError("booking_not_found", "Booking was not found"),
    );

    const response = await amendBooking(
      voiceRequest("/api/voice/amend-booking", {
        bookingId: "missing",
        verificationToken: "verification-token-1234567890",
        startsAt: "2026-06-08T18:30:00.000Z",
        partySize: 4,
      }),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_found",
    });
  });

  it("maps outside-hours amendment errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedAmendVoiceBooking.mockRejectedValueOnce(
      new BookingAmendmentError("outside_opening_hours", "Outside opening hours"),
    );

    const response = await amendBooking(
      voiceRequest("/api/voice/amend-booking", {
        bookingId: "booking_123",
        verificationToken: "verification-token-1234567890",
        startsAt: "2026-06-08T12:00:00.000Z",
        partySize: 4,
      }),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: "outside_opening_hours",
    });
  });

  it("maps non-amendable booking errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedAmendVoiceBooking.mockRejectedValueOnce(
      new BookingAmendmentError("booking_not_amendable", "Booking cannot be amended"),
    );

    const response = await amendBooking(
      voiceRequest("/api/voice/amend-booking", {
        bookingId: "booking_123",
        verificationToken: "verification-token-1234567890",
        startsAt: "2026-06-08T18:30:00.000Z",
        partySize: 4,
      }),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_amendable",
    });
  });

  it("maps startsAt parsing errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCheckVoiceBooking.mockImplementationOnce(() => {
      throw new Error("startsAt must be a valid date-time");
    });

    const response = await checkBooking(
      voiceRequest("/api/voice/check-booking", {
        customerName: "Adeel",
        startsAt: "not-a-date",
        partySize: 4,
        phoneNumber: "+447700900000",
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });

  it("maps cancellation errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCancelVoiceBooking.mockRejectedValueOnce(
      new BookingCancellationError("booking_not_cancellable", "Booking cannot be cancelled"),
    );

    const response = await cancelBooking(
      voiceRequest("/api/voice/cancel-booking", {
        bookingId: "booking_123",
        verificationToken: "verification-token-1234567890",
      }),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_cancellable",
    });
  });

  it("maps missing booking cancellation errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCancelVoiceBooking.mockRejectedValueOnce(
      new BookingCancellationError("booking_not_found", "Booking was not found"),
    );

    const response = await cancelBooking(
      voiceRequest("/api/voice/cancel-booking", {
        bookingId: "missing",
        verificationToken: "verification-token-1234567890",
      }),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_found",
    });
  });

  it("requires a valid verification token for booking mutations", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedCancelVoiceBooking.mockRejectedValueOnce(
      new BookingVerificationError(
        "booking_verification_required",
        "A valid booking verification is required",
      ),
    );

    const response = await cancelBooking(
      voiceRequest("/api/voice/cancel-booking", {
        bookingId: "booking_123",
        verificationToken: "verification-token-1234567890",
      }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_verification_required",
    });
  });

  it("maps validation errors for voice tools", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedFindVoiceBookings.mockRejectedValueOnce(new ZodError([]));

    const response = await findBookings(voiceRequest("/api/voice/find-bookings", {}));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });

  it("rethrows unexpected voice tool errors", async () => {
    vi.stubEnv("VOICE_API_SECRET", "voice-secret");
    mockedFindVoiceBookings.mockRejectedValueOnce(new Error("Database unavailable"));

    await expect(findBookings(voiceRequest("/api/voice/find-bookings", {}))).rejects.toThrow(
      "Database unavailable",
    );
  });
});
