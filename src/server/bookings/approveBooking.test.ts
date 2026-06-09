import type { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { BookingRepository, ListedBooking } from "@/server/bookings/bookingRepository";
import {
  noopBookingSmsService,
  type BookingSmsInput,
  type BookingSmsService,
} from "@/server/notifications/bookingSms";

import { approveBooking, BookingApprovalError, declineBooking } from "./approveBooking";

function makeBooking(overrides: Partial<ListedBooking> = {}): ListedBooking {
  return {
    id: "booking_123",
    customerId: "customer_123",
    businessId: "purple-olive-liverpool",
    startsAt: new Date("2026-06-08T17:00:00.000Z"),
    businessDate: "2026-06-08",
    partySize: 9,
    status: "pending_approval",
    approvalReasons: ["large_party"],
    notes: null,
    createdAt: new Date("2026-06-08T12:00:00.000Z"),
    customer: {
      id: "customer_123",
      name: "Adeel",
      phoneNumber: "+447700900000",
    },
    ...overrides,
  };
}

function createFakeRepository(booking: ListedBooking | null): {
  repository: BookingRepository;
  updates: Array<{ businessId: string; bookingId: string; status: BookingStatus }>;
} {
  const updates: Array<{ businessId: string; bookingId: string; status: BookingStatus }> = [];

  return {
    updates,
    repository: {
      async create() {
        throw new Error("create is not used in approval tests");
      },
      async getById() {
        return booking;
      },
      async listByBusinessDate() {
        throw new Error("listByBusinessDate is not used in approval tests");
      },
      async updateDetails() {
        throw new Error("updateDetails is not used in approval tests");
      },
      async updateStatus(input) {
        updates.push(input);

        if (!booking) {
          throw new Error("Cannot update missing booking");
        }

        return {
          ...booking,
          status: input.status,
        };
      },
    },
  };
}

function createFakeSmsService(): { service: BookingSmsService; queuedInputs: BookingSmsInput[] } {
  const queuedInputs: BookingSmsInput[] = [];

  return {
    queuedInputs,
    service: {
      async queue(input) {
        queuedInputs.push(input);
      },
    },
  };
}

describe("approveBooking", () => {
  it("approves a pending approval booking", async () => {
    const { repository, updates } = createFakeRepository(makeBooking());
    const { service, queuedInputs } = createFakeSmsService();

    const response = await approveBooking(
      "booking_123",
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(updates).toEqual([
      {
        businessId: "purple-olive-liverpool",
        bookingId: "booking_123",
        status: "confirmed",
      },
    ]);
    expect(response.booking.status).toBe("confirmed");
    expect(queuedInputs[0]?.purpose).toBe("booking_approved");
  });

  it("declines a pending approval booking", async () => {
    const { repository, updates } = createFakeRepository(makeBooking());
    const { service, queuedInputs } = createFakeSmsService();

    const response = await declineBooking(
      "booking_123",
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(updates[0]?.status).toBe("declined");
    expect(response.booking.status).toBe("declined");
    expect(queuedInputs[0]?.purpose).toBe("booking_declined");
  });

  it("rejects missing bookings", async () => {
    const { repository, updates } = createFakeRepository(null);

    await expect(
      approveBooking("missing", repository, purpleOliveBusinessProfile, noopBookingSmsService),
    ).rejects.toThrow(BookingApprovalError);
    expect(updates).toEqual([]);
  });

  it("rejects bookings that are not pending approval", async () => {
    const { repository, updates } = createFakeRepository(makeBooking({ status: "confirmed" }));

    await expect(
      approveBooking("booking_123", repository, purpleOliveBusinessProfile, noopBookingSmsService),
    ).rejects.toThrow("pending approval");
    expect(updates).toEqual([]);
  });
});
