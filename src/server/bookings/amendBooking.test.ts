import type { ApprovalReason, BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { BookingRepository, ListedBooking } from "@/server/bookings/bookingRepository";
import {
  noopBookingSmsService,
  type BookingSmsInput,
  type BookingSmsService,
} from "@/server/notifications/bookingSms";

import { amendBooking, BookingAmendmentError } from "./amendBooking";

type DetailsUpdate = {
  businessId: string;
  bookingId: string;
  startsAt: Date;
  businessDate: string;
  partySize: number;
  status: BookingStatus;
  approvalReasons: ApprovalReason[];
  notes: string | null;
};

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

function createFakeRepository(
  booking: ListedBooking | null,
  existingBookings: ListedBooking[] = [],
): {
  repository: BookingRepository;
  updates: DetailsUpdate[];
} {
  const updates: DetailsUpdate[] = [];

  return {
    updates,
    repository: {
      async create() {
        throw new Error("create is not used in amendment tests");
      },
      async getById() {
        return booking;
      },
      async listByBusinessDate() {
        return existingBookings;
      },
      async updateDetails(input) {
        updates.push(input);

        if (!booking) {
          throw new Error("Cannot update missing booking");
        }

        return {
          ...booking,
          startsAt: input.startsAt,
          businessDate: input.businessDate,
          partySize: input.partySize,
          status: input.status,
          approvalReasons: input.approvalReasons,
          notes: input.notes,
        };
      },
      async updateStatus() {
        throw new Error("updateStatus is not used in amendment tests");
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

describe("amendBooking", () => {
  it("amends a confirmed booking", async () => {
    const { repository, updates } = createFakeRepository(makeBooking());
    const { service, queuedInputs } = createFakeSmsService();

    const response = await amendBooking(
      "booking_123",
      {
        startsAt: "2026-06-08T18:30:00.000Z",
        partySize: 4,
        notes: "Window table",
      },
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({
      businessId: "purple-olive-liverpool",
      bookingId: "booking_123",
      businessDate: "2026-06-08",
      partySize: 4,
      status: "confirmed",
      approvalReasons: [],
      notes: "Window table",
    });
    expect(response.booking.status).toBe("confirmed");
    expect(response.booking.notes).toBe("Window table");
    expect(queuedInputs[0]?.purpose).toBe("booking_amended");
  });

  it("moves amended large-party bookings back to pending approval", async () => {
    const { repository, updates } = createFakeRepository(makeBooking());
    const { service, queuedInputs } = createFakeSmsService();

    const response = await amendBooking(
      "booking_123",
      {
        startsAt: "2026-06-08T18:30:00.000Z",
        partySize: 9,
      },
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(updates[0]).toMatchObject({
      status: "pending_approval",
      approvalReasons: ["large_party"],
      notes: null,
    });
    expect(response.booking.status).toBe("pending_approval");
    expect(queuedInputs[0]?.purpose).toBe("booking_pending_approval");
  });

  it("moves capacity-constrained amendments back to pending approval", async () => {
    const { repository, updates } = createFakeRepository(makeBooking(), [
      makeBooking({
        id: "existing_booking_123",
        partySize: 96,
        startsAt: new Date("2026-06-08T17:30:00.000Z"),
      }),
    ]);
    const { service, queuedInputs } = createFakeSmsService();

    const response = await amendBooking(
      "booking_123",
      {
        startsAt: "2026-06-08T18:45:00+01:00",
        partySize: 6,
      },
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(updates[0]).toMatchObject({
      status: "pending_approval",
      approvalReasons: ["capacity_limit"],
    });
    expect(response.booking.status).toBe("pending_approval");
    expect(queuedInputs[0]?.purpose).toBe("booking_pending_approval");
  });

  it("rejects missing bookings", async () => {
    const { repository, updates } = createFakeRepository(null);

    await expect(
      amendBooking(
        "missing",
        {
          startsAt: "2026-06-08T18:30:00.000Z",
          partySize: 4,
        },
        repository,
        purpleOliveBusinessProfile,
        noopBookingSmsService,
      ),
    ).rejects.toThrow(BookingAmendmentError);
    expect(updates).toEqual([]);
  });

  it("rejects bookings that are already closed", async () => {
    const { repository, updates } = createFakeRepository(makeBooking({ status: "cancelled" }));

    await expect(
      amendBooking(
        "booking_123",
        {
          startsAt: "2026-06-08T18:30:00.000Z",
          partySize: 4,
        },
        repository,
        purpleOliveBusinessProfile,
        noopBookingSmsService,
      ),
    ).rejects.toThrow("active bookings");
    expect(updates).toEqual([]);
  });

  it("rejects amendments outside opening hours", async () => {
    const { repository, updates } = createFakeRepository(makeBooking());

    await expect(
      amendBooking(
        "booking_123",
        {
          startsAt: "2026-06-08T12:00:00.000Z",
          partySize: 4,
        },
        repository,
        purpleOliveBusinessProfile,
        noopBookingSmsService,
      ),
    ).rejects.toThrow("opening hours");
    expect(updates).toEqual([]);
  });
});
