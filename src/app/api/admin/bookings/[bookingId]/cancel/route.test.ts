import { describe, expect, it, vi } from "vitest";

import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { cancelBooking, BookingCancellationError } from "@/server/bookings/cancelBooking";

import { POST } from "./route";

vi.mock("@/server/bookings/cancelBooking", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/bookings/cancelBooking")>();

  return {
    ...original,
    cancelBooking: vi.fn(),
  };
});

vi.mock("@/server/adminAudit/recordAdminAuditLog", () => ({
  recordAdminAuditEvent: vi.fn(),
}));

const mockedCancelBooking = vi.mocked(cancelBooking);
const mockedRecordAdminAuditEvent = vi.mocked(recordAdminAuditEvent);

describe("POST /api/admin/bookings/:bookingId/cancel", () => {
  it("cancels a booking", async () => {
    mockedCancelBooking.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      booking: {
        id: "booking_123",
        startsAt: "2026-06-08T17:00:00.000Z",
        businessDate: "2026-06-08",
        partySize: 4,
        status: "cancelled",
        approvalReasons: [],
        notes: null,
        createdAt: "2026-06-08T12:00:00.000Z",
        customer: {
          id: "customer_123",
          name: "Adeel",
          phoneNumber: "+447700900000",
        },
      },
    });

    const request = new Request("http://localhost");
    const response = await POST(request, {
      params: Promise.resolve({ bookingId: "booking_123" }),
    });

    expect(mockedCancelBooking).toHaveBeenCalledWith("booking_123");
    expect(mockedRecordAdminAuditEvent).toHaveBeenCalledWith(request, {
      action: "booking_cancelled",
      entityType: "booking",
      entityId: "booking_123",
      metadata: {
        businessDate: "2026-06-08",
        partySize: 4,
        status: "cancelled",
      },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        id: "booking_123",
        status: "cancelled",
      },
    });
  });

  it("returns not found for missing bookings", async () => {
    mockedCancelBooking.mockRejectedValueOnce(
      new BookingCancellationError("booking_not_found", "Booking was not found"),
    );

    const response = await POST(new Request("http://localhost"), {
      params: Promise.resolve({ bookingId: "missing" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_found",
    });
  });

  it("returns conflict for bookings that cannot be cancelled", async () => {
    mockedCancelBooking.mockRejectedValueOnce(
      new BookingCancellationError(
        "booking_not_cancellable",
        "Only active bookings can be cancelled",
      ),
    );

    const response = await POST(new Request("http://localhost"), {
      params: Promise.resolve({ bookingId: "booking_123" }),
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_cancellable",
    });
  });
});
