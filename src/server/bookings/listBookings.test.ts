import type { BookingRepository, ListedBooking } from "@/server/bookings/bookingRepository";
import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import { describe, expect, it } from "vitest";

import { listBookingsPayload } from "./listBookings";

function makeBooking(overrides: Partial<ListedBooking> = {}): ListedBooking {
  return {
    id: "booking_123",
    customerId: "customer_123",
    businessId: "purple-olive-liverpool",
    startsAt: new Date("2026-06-08T17:00:00.000Z"),
    businessDate: "2026-06-08",
    partySize: 2,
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

function createFakeRepository(bookings: ListedBooking[]): {
  repository: BookingRepository;
  listInputs: Array<{ businessId: string; businessDate: string }>;
} {
  const listInputs: Array<{ businessId: string; businessDate: string }> = [];

  return {
    listInputs,
    repository: {
      async create() {
        throw new Error("create is not used in list tests");
      },
      async getById() {
        throw new Error("getById is not used in list tests");
      },
      async listByBusinessDate(input) {
        listInputs.push(input);
        return bookings;
      },
      async updateDetails() {
        throw new Error("updateDetails is not used in list tests");
      },
      async updateStatus() {
        throw new Error("updateStatus is not used in list tests");
      },
    },
  };
}

describe("listBookingsPayload", () => {
  it("lists bookings for an explicit business-local date", async () => {
    const { repository, listInputs } = createFakeRepository([makeBooking()]);

    const response = await listBookingsPayload(
      {
        date: "2026-06-08",
      },
      repository,
      purpleOliveBusinessProfile,
    );

    expect(listInputs).toEqual([
      {
        businessId: "purple-olive-liverpool",
        businessDate: "2026-06-08",
      },
    ]);
    expect(response).toEqual({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      date: "2026-06-08",
      bookings: [
        {
          id: "booking_123",
          startsAt: "2026-06-08T17:00:00.000Z",
          businessDate: "2026-06-08",
          partySize: 2,
          status: "confirmed",
          approvalReasons: [],
          notes: null,
          createdAt: "2026-06-08T12:00:00.000Z",
          customer: {
            id: "customer_123",
            name: "Adeel",
            phoneNumber: "+447700900000",
          },
        },
      ],
    });
  });

  it("defaults to the current business-local date", async () => {
    const { repository, listInputs } = createFakeRepository([]);

    await listBookingsPayload(
      {},
      repository,
      purpleOliveBusinessProfile,
      new Date("2026-06-08T23:30:00.000Z"),
    );

    expect(listInputs[0]?.businessDate).toBe("2026-06-09");
  });

  it("rejects invalid dates", async () => {
    const { repository } = createFakeRepository([]);

    await expect(
      listBookingsPayload(
        {
          date: "08-06-2026",
        },
        repository,
        purpleOliveBusinessProfile,
      ),
    ).rejects.toThrow();
  });
});
