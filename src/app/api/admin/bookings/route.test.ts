import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { BookingCreationError, createBookingPayload } from "@/server/bookings/createBooking";
import { listBookingsPayload } from "@/server/bookings/listBookings";

import { GET, POST } from "./route";

vi.mock("@/server/adminAudit/recordAdminAuditLog", () => ({
  recordAdminAuditEvent: vi.fn(),
}));

vi.mock("@/server/bookings/createBooking", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/bookings/createBooking")>();

  return {
    ...original,
    createBookingPayload: vi.fn(),
  };
});

vi.mock("@/server/bookings/listBookings", () => ({
  listBookingsPayload: vi.fn(),
}));

const mockedCreateBookingPayload = vi.mocked(createBookingPayload);
const mockedListBookingsPayload = vi.mocked(listBookingsPayload);
const mockedRecordAdminAuditEvent = vi.mocked(recordAdminAuditEvent);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("/api/admin/bookings", () => {
  it("lists bookings for the requested date", async () => {
    mockedListBookingsPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      date: "2026-06-08",
      bookings: [],
    });

    const response = await GET(new Request("http://localhost/api/admin/bookings?date=2026-06-08"));

    expect(mockedListBookingsPayload).toHaveBeenCalledWith({ date: "2026-06-08" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      date: "2026-06-08",
      bookings: [],
    });
  });

  it("returns validation issues for invalid dates", async () => {
    mockedListBookingsPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await GET(new Request("http://localhost/api/admin/bookings?date=bad-date"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });

  it("creates a booking and records an admin audit event", async () => {
    const payload = {
      customerName: "Adeel",
      startsAt: "2026-06-08T18:00:00+01:00",
      partySize: 2,
      phoneNumber: "+447700900000",
    };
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
        decision: "auto_confirm",
        approvalReasons: [],
        tableDurationMinutes: 90,
        notes: null,
        createdAt: "2026-06-08T12:00:00.000Z",
      },
    });

    const request = new Request("http://localhost/api/admin/bookings", {
      body: JSON.stringify(payload),
      method: "POST",
    });
    const response = await POST(request);

    expect(mockedCreateBookingPayload).toHaveBeenCalledWith(payload);
    expect(mockedRecordAdminAuditEvent).toHaveBeenCalledWith(request, {
      action: "booking_created",
      entityType: "booking",
      entityId: "booking_123",
      metadata: {
        businessDate: "2026-06-08",
        partySize: 2,
        status: "confirmed",
      },
    });
    expect(response.status).toBe(201);
  });

  it("returns validation issues for invalid create payloads", async () => {
    mockedCreateBookingPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await POST(
      new Request("http://localhost/api/admin/bookings", {
        body: JSON.stringify({}),
        method: "POST",
      }),
    );

    expect(response.status).toBe(400);
    expect(mockedRecordAdminAuditEvent).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });

  it("returns unprocessable for outside-hours booking creation", async () => {
    mockedCreateBookingPayload.mockRejectedValueOnce(
      new BookingCreationError("outside_opening_hours", "Outside opening hours"),
    );

    const response = await POST(
      new Request("http://localhost/api/admin/bookings", {
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "2026-06-08T12:00:00.000Z",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(422);
    expect(mockedRecordAdminAuditEvent).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toMatchObject({
      error: "outside_opening_hours",
    });
  });

  it("returns invalid request for bad start times", async () => {
    mockedCreateBookingPayload.mockRejectedValueOnce(new Error("startsAt must be valid"));

    const response = await POST(
      new Request("http://localhost/api/admin/bookings", {
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "bad-date",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(400);
    expect(mockedRecordAdminAuditEvent).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });
});
