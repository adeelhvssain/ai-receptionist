import type { ApprovalReason, BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { bookingDecisions } from "@/lib/bookingRules";
import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type {
  BookingRepository,
  ListedBooking,
  PersistBookingInput,
  PersistedBooking,
} from "@/server/bookings/bookingRepository";
import {
  noopBookingSmsService,
  type BookingSmsInput,
  type BookingSmsService,
} from "@/server/notifications/bookingSms";

import { BookingCreationError, createBookingPayload } from "./createBooking";

function makeExistingBooking(overrides: Partial<ListedBooking> = {}): ListedBooking {
  return {
    id: "existing_booking_123",
    customerId: "existing_customer_123",
    businessId: "purple-olive-liverpool",
    startsAt: new Date("2026-06-08T17:30:00.000Z"),
    businessDate: "2026-06-08",
    partySize: 2,
    status: "confirmed",
    approvalReasons: [],
    notes: null,
    createdAt: new Date("2026-06-08T12:00:00.000Z"),
    customer: {
      id: "existing_customer_123",
      name: "Existing Customer",
      phoneNumber: "+447700900001",
    },
    ...overrides,
  };
}

function createFakeRepository(existingBookings: ListedBooking[] = []): {
  repository: BookingRepository;
  createdInputs: PersistBookingInput[];
} {
  const createdInputs: PersistBookingInput[] = [];

  return {
    createdInputs,
    repository: {
      async create(input) {
        createdInputs.push(input);

        return {
          id: "booking_123",
          customerId: "customer_123",
          businessId: input.business.id,
          startsAt: input.booking.startsAt,
          businessDate: input.booking.businessDate,
          partySize: input.booking.partySize,
          status: input.booking.status,
          approvalReasons: input.booking.approvalReasons,
          notes: input.booking.notes ?? null,
          createdAt: new Date("2026-06-08T12:00:00.000Z"),
        } satisfies PersistedBooking;
      },
      async getById() {
        throw new Error("getById is not used in create tests");
      },
      async listByBusinessDate() {
        return existingBookings;
      },
      async updateDetails() {
        throw new Error("updateDetails is not used in create tests");
      },
      async updateStatus() {
        throw new Error("updateStatus is not used in create tests");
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

describe("createBookingPayload", () => {
  it("persists auto-confirmed bookings as confirmed", async () => {
    const { repository, createdInputs } = createFakeRepository();
    const { service, queuedInputs } = createFakeSmsService();

    const response = await createBookingPayload(
      {
        customerName: "Adeel",
        startsAt: "2026-06-08T18:00:00+01:00",
        partySize: 2,
        phoneNumber: "+447700900000",
      },
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(createdInputs).toHaveLength(1);
    expect(createdInputs[0]?.booking.status).toBe("confirmed" satisfies BookingStatus);
    expect(createdInputs[0]?.booking.businessDate).toBe("2026-06-08");
    expect(createdInputs[0]?.booking.approvalReasons).toEqual([]);
    expect(response).toMatchObject({
      business: {
        id: "purple-olive-liverpool",
      },
      customer: {
        id: "customer_123",
        name: "Adeel",
        phoneNumber: "+447700900000",
      },
      booking: {
        id: "booking_123",
        businessDate: "2026-06-08",
        status: "confirmed",
        decision: bookingDecisions.autoConfirm,
        approvalReasons: [],
      },
    });
    expect(queuedInputs).toMatchObject([
      {
        purpose: "booking_confirmed",
        booking: {
          id: "booking_123",
          partySize: 2,
        },
        customer: {
          id: "customer_123",
          phoneNumber: "+447700900000",
        },
      },
    ]);
  });

  it("persists approval-required bookings as pending approval", async () => {
    const { repository, createdInputs } = createFakeRepository();
    const { service, queuedInputs } = createFakeSmsService();

    const response = await createBookingPayload(
      {
        customerName: "Adeel",
        startsAt: "2026-06-08T18:00:00+01:00",
        partySize: 9,
        phoneNumber: "+447700900000",
        notes: "Birthday meal",
      },
      repository,
      purpleOliveBusinessProfile,
      service,
    );

    expect(createdInputs[0]?.booking.status).toBe("pending_approval" satisfies BookingStatus);
    expect(createdInputs[0]?.booking.approvalReasons).toEqual([
      "large_party" satisfies ApprovalReason,
    ]);
    expect(response.booking).toMatchObject({
      status: "pending_approval",
      decision: bookingDecisions.requiresApproval,
      approvalReasons: ["large_party"],
      notes: "Birthday meal",
    });
    expect(queuedInputs[0]?.purpose).toBe("booking_pending_approval");
  });

  it("persists special-event bookings with the matching approval reason", async () => {
    const { repository, createdInputs } = createFakeRepository();

    const response = await createBookingPayload(
      {
        customerName: "Adeel",
        startsAt: "2026-12-25T18:00:00+00:00",
        partySize: 2,
        phoneNumber: "+447700900000",
      },
      repository,
      purpleOliveBusinessProfile,
      noopBookingSmsService,
    );

    expect(createdInputs[0]?.booking.status).toBe("pending_approval" satisfies BookingStatus);
    expect(createdInputs[0]?.booking.approvalReasons).toEqual([
      "special_event_date" satisfies ApprovalReason,
    ]);
    expect(response.booking).toMatchObject({
      status: "pending_approval",
      approvalReasons: ["special_event_date"],
    });
  });

  it("requires approval when overlapping bookings exceed approximate capacity", async () => {
    const { repository, createdInputs } = createFakeRepository([
      makeExistingBooking({
        partySize: 96,
      }),
    ]);

    const response = await createBookingPayload(
      {
        customerName: "Adeel",
        startsAt: "2026-06-08T18:45:00+01:00",
        partySize: 6,
        phoneNumber: "+447700900000",
      },
      repository,
      purpleOliveBusinessProfile,
      noopBookingSmsService,
    );

    expect(createdInputs[0]?.booking.status).toBe("pending_approval" satisfies BookingStatus);
    expect(createdInputs[0]?.booking.approvalReasons).toEqual([
      "capacity_limit" satisfies ApprovalReason,
    ]);
    expect(response.booking).toMatchObject({
      status: "pending_approval",
      decision: bookingDecisions.requiresApproval,
      approvalReasons: ["capacity_limit"],
    });
  });

  it("does not persist bookings outside opening hours", async () => {
    const { repository, createdInputs } = createFakeRepository();

    await expect(
      createBookingPayload(
        {
          customerName: "Adeel",
          startsAt: "2026-06-08T17:00:00+01:00",
          partySize: 2,
          phoneNumber: "+447700900000",
        },
        repository,
        purpleOliveBusinessProfile,
        noopBookingSmsService,
      ),
    ).rejects.toThrow(BookingCreationError);

    expect(createdInputs).toHaveLength(0);
  });

  it("rejects invalid date-times", async () => {
    const { repository } = createFakeRepository();

    await expect(
      createBookingPayload(
        {
          customerName: "Adeel",
          startsAt: "not-a-date",
          partySize: 2,
          phoneNumber: "+447700900000",
        },
        repository,
        purpleOliveBusinessProfile,
        noopBookingSmsService,
      ),
    ).rejects.toThrow("startsAt");
  });
});
