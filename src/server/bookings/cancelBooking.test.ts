import type { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { BookingRepository, ListedBooking } from "@/server/bookings/bookingRepository";
import {
  noopBookingSmsService,
  type BookingSmsInput,
  type BookingSmsService,
} from "@/server/notifications/bookingSms";

import { cancelBooking, BookingCancellationError } from "./cancelBooking";

function makeBooking(overrides: Partial<ListedBooking> = {}): ListedBooking {
  return {
    id: "booking_123",
    customerId: "customer_123",
    businessId: "purple-olive-liverpool",
    startsAt: new Date("2026-06-08T17:00:00.000Z"),
    businessDate: "2026-06-08",
    partySize: 4,
    status: "confirmed",
    approvalReasons: [],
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
        throw new Error("create is not used in cancellation tests");
      },
      async getById() {
        return booking;
      },
      async listByBusinessDate() {
        throw new Error("listByBusinessDate is not used in cancellation tests");
      },
      async updateDetails() {
        throw new Error("updateDetails is not used in cancellation tests");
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

describe("cancelBooking", () => {
  it("cancels a confirmed booking", async () => {
    const { repository, updates } = createFakeRepository(makeBooking());
    const { service, queuedInputs } = createFakeSmsService();

    const response = await cancelBooking(
      "booking_123",
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(updates).toEqual([
      {
        businessId: "purple-olive-liverpool",
        bookingId: "booking_123",
        status: "cancelled",
      },
    ]);
    expect(response.booking.status).toBe("cancelled");
    expect(queuedInputs[0]?.purpose).toBe("booking_cancelled");
  });

  it("cancels a booking that needs follow up", async () => {
    const { repository, updates } = createFakeRepository(
      makeBooking({ status: "needs_follow_up" }),
    );

    const response = await cancelBooking(
      "booking_123",
      repository,
      purpleOliveBusinessProfile,
      noopBookingSmsService,
    );

    expect(updates[0]?.status).toBe("cancelled");
    expect(response.booking.status).toBe("cancelled");
  });

  it("rejects missing bookings", async () => {
    const { repository, updates } = createFakeRepository(null);

    await expect(
      cancelBooking("missing", repository, purpleOliveBusinessProfile, noopBookingSmsService),
    ).rejects.toThrow(BookingCancellationError);
    expect(updates).toEqual([]);
  });

  it("rejects bookings that are already closed", async () => {
    const { repository, updates } = createFakeRepository(makeBooking({ status: "declined" }));

    await expect(
      cancelBooking("booking_123", repository, purpleOliveBusinessProfile, noopBookingSmsService),
    ).rejects.toThrow("active bookings");
    expect(updates).toEqual([]);
  });
});
