import { afterEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { bookingDecisions } from "@/lib/bookingRules";
import { BookingCreationError, createBookingPayload } from "@/server/bookings/createBooking";
import { resetRateLimitBucketsForTests } from "@/server/rateLimit";

import { POST } from "./route";

vi.mock("@/server/bookings/createBooking", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/bookings/createBooking")>();

  return {
    ...original,
    createBookingPayload: vi.fn(),
  };
});

const mockedCreateBookingPayload = vi.mocked(createBookingPayload);

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  resetRateLimitBucketsForTests();
});

describe("POST /api/bookings", () => {
  it("creates a booking", async () => {
    mockedCreateBookingPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      customer: {
        id: "customer_123",
        name: "Adeel",
        phoneNumber: "+447700900000",
      },
      booking: {
        id: "booking_123",
        startsAt: "2026-06-08T17:00:00.000Z",
        businessDate: "2026-06-08",
        partySize: 2,
        status: "confirmed",
        decision: bookingDecisions.autoConfirm,
        approvalReasons: [],
        tableDurationMinutes: 90,
        notes: null,
        createdAt: "2026-06-08T12:00:00.000Z",
      },
    });

    const response = await POST(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "2026-06-08T18:00:00+01:00",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
      }),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        id: "booking_123",
        status: "confirmed",
      },
    });
  });

  it("returns bad request for invalid payloads", async () => {
    mockedCreateBookingPayload.mockRejectedValueOnce(
      new Error("startsAt must be a valid date-time"),
    );

    const response = await POST(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "not-a-date",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });

  it("returns validation issues for schema errors", async () => {
    mockedCreateBookingPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await POST(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });

  it("returns unprocessable entity outside opening hours", async () => {
    mockedCreateBookingPayload.mockRejectedValueOnce(
      new BookingCreationError(
        "outside_opening_hours",
        "Booking cannot be created outside opening hours",
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "2026-06-08T17:00:00+01:00",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
      }),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: "outside_opening_hours",
    });
  });

  it("rate limits excessive booking requests", async () => {
    vi.stubEnv("RATE_LIMIT_PUBLIC_BOOKINGS_LIMIT", "1");
    mockedCreateBookingPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      customer: {
        id: "customer_123",
        name: "Adeel",
        phoneNumber: "+447700900000",
      },
      booking: {
        id: "booking_123",
        startsAt: "2026-06-08T17:00:00.000Z",
        businessDate: "2026-06-08",
        partySize: 2,
        status: "confirmed",
        decision: bookingDecisions.autoConfirm,
        approvalReasons: [],
        tableDurationMinutes: 90,
        notes: null,
        createdAt: "2026-06-08T12:00:00.000Z",
      },
    });

    const firstResponse = await POST(bookingRequest());
    const secondResponse = await POST(bookingRequest());

    expect(firstResponse.status).not.toBe(429);
    expect(secondResponse.status).toBe(429);
    expect(mockedCreateBookingPayload).toHaveBeenCalledTimes(1);
    await expect(secondResponse.json()).resolves.toMatchObject({
      error: "rate_limited",
    });
  });
});

function bookingRequest(): Request {
  return new Request("http://localhost/api/bookings", {
    body: JSON.stringify({
      customerName: "Adeel",
      startsAt: "2026-06-08T18:00:00+01:00",
      partySize: 2,
      phoneNumber: "+447700900000",
    }),
    headers: {
      "x-forwarded-for": "203.0.113.10",
    },
    method: "POST",
  });
}
