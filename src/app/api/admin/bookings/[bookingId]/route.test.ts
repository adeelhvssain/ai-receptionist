import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { amendBooking, BookingAmendmentError } from "@/server/bookings/amendBooking";

import { PATCH } from "./route";

vi.mock("@/server/bookings/amendBooking", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/bookings/amendBooking")>();

  return {
    ...original,
    amendBooking: vi.fn(),
  };
});

vi.mock("@/server/adminAudit/recordAdminAuditLog", () => ({
  recordAdminAuditEvent: vi.fn(),
}));

const mockedAmendBooking = vi.mocked(amendBooking);
const mockedRecordAdminAuditEvent = vi.mocked(recordAdminAuditEvent);

describe("PATCH /api/admin/bookings/:bookingId", () => {
  it("amends a booking", async () => {
    mockedAmendBooking.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      booking: {
        id: "booking_123",
        startsAt: "2026-06-08T18:30:00.000Z",
        businessDate: "2026-06-08",
        partySize: 4,
        status: "confirmed",
        approvalReasons: [],
        notes: "Window table",
        createdAt: "2026-06-08T12:00:00.000Z",
        customer: {
          id: "customer_123",
          name: "Adeel",
          phoneNumber: "+447700900000",
        },
      },
    });
    const payload = {
      startsAt: "2026-06-08T18:30:00.000Z",
      partySize: 4,
      notes: "Window table",
    };

    const request = new Request("http://localhost", {
      body: JSON.stringify(payload),
      method: "PATCH",
    });
    const response = await PATCH(request, {
      params: Promise.resolve({ bookingId: "booking_123" }),
    });

    expect(mockedAmendBooking).toHaveBeenCalledWith("booking_123", payload);
    expect(mockedRecordAdminAuditEvent).toHaveBeenCalledWith(request, {
      action: "booking_amended",
      entityType: "booking",
      entityId: "booking_123",
      metadata: {
        businessDate: "2026-06-08",
        partySize: 4,
        status: "confirmed",
      },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        id: "booking_123",
        notes: "Window table",
      },
    });
  });

  it("returns validation issues for invalid payloads", async () => {
    mockedAmendBooking.mockRejectedValueOnce(new ZodError([]));

    const response = await PATCH(
      new Request("http://localhost", {
        body: JSON.stringify({}),
        method: "PATCH",
      }),
      {
        params: Promise.resolve({ bookingId: "booking_123" }),
      },
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });

  it("returns not found for missing bookings", async () => {
    mockedAmendBooking.mockRejectedValueOnce(
      new BookingAmendmentError("booking_not_found", "Booking was not found"),
    );

    const response = await PATCH(
      new Request("http://localhost", {
        body: JSON.stringify({
          startsAt: "2026-06-08T18:30:00.000Z",
          partySize: 4,
        }),
        method: "PATCH",
      }),
      {
        params: Promise.resolve({ bookingId: "missing" }),
      },
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_found",
    });
  });

  it("returns conflict for closed bookings", async () => {
    mockedAmendBooking.mockRejectedValueOnce(
      new BookingAmendmentError("booking_not_amendable", "Only active bookings can be amended"),
    );

    const response = await PATCH(
      new Request("http://localhost", {
        body: JSON.stringify({
          startsAt: "2026-06-08T18:30:00.000Z",
          partySize: 4,
        }),
        method: "PATCH",
      }),
      {
        params: Promise.resolve({ bookingId: "booking_123" }),
      },
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_amendable",
    });
  });

  it("returns unprocessable for outside-hours amendments", async () => {
    mockedAmendBooking.mockRejectedValueOnce(
      new BookingAmendmentError("outside_opening_hours", "Outside opening hours"),
    );

    const response = await PATCH(
      new Request("http://localhost", {
        body: JSON.stringify({
          startsAt: "2026-06-08T12:00:00.000Z",
          partySize: 4,
        }),
        method: "PATCH",
      }),
      {
        params: Promise.resolve({ bookingId: "booking_123" }),
      },
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: "outside_opening_hours",
    });
  });
});
