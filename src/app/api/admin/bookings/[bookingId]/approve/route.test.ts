import { describe, expect, it, vi } from "vitest";

import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { approveBooking, BookingApprovalError } from "@/server/bookings/approveBooking";

import { POST } from "./route";

vi.mock("@/server/bookings/approveBooking", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/bookings/approveBooking")>();

  return {
    ...original,
    approveBooking: vi.fn(),
  };
});

vi.mock("@/server/adminAudit/recordAdminAuditLog", () => ({
  recordAdminAuditEvent: vi.fn(),
}));

const mockedApproveBooking = vi.mocked(approveBooking);
const mockedRecordAdminAuditEvent = vi.mocked(recordAdminAuditEvent);

describe("POST /api/admin/bookings/:bookingId/approve", () => {
  it("approves a booking", async () => {
    mockedApproveBooking.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      booking: {
        id: "booking_123",
        startsAt: "2026-06-08T17:00:00.000Z",
        businessDate: "2026-06-08",
        partySize: 9,
        status: "confirmed",
        approvalReasons: ["large_party"],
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

    expect(mockedApproveBooking).toHaveBeenCalledWith("booking_123");
    expect(mockedRecordAdminAuditEvent).toHaveBeenCalledWith(request, {
      action: "booking_approved",
      entityType: "booking",
      entityId: "booking_123",
      metadata: {
        businessDate: "2026-06-08",
        partySize: 9,
        status: "confirmed",
      },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      booking: {
        id: "booking_123",
        status: "confirmed",
      },
    });
  });

  it("returns not found for missing bookings", async () => {
    mockedApproveBooking.mockRejectedValueOnce(
      new BookingApprovalError("booking_not_found", "Booking was not found"),
    );

    const response = await POST(new Request("http://localhost"), {
      params: Promise.resolve({ bookingId: "missing" }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_found",
    });
  });

  it("returns conflict for bookings that are not pending approval", async () => {
    mockedApproveBooking.mockRejectedValueOnce(
      new BookingApprovalError(
        "booking_not_pending_approval",
        "Only pending approval bookings can be approved or declined",
      ),
    );

    const response = await POST(new Request("http://localhost"), {
      params: Promise.resolve({ bookingId: "booking_123" }),
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "booking_not_pending_approval",
    });
  });
});
