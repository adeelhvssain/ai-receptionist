import { describe, expect, it } from "vitest";

import { evaluateBookingCapacity } from "./capacity";

describe("evaluateBookingCapacity", () => {
  it("requires approval when overlapping active bookings exceed capacity", () => {
    expect(
      evaluateBookingCapacity({
        requestedStartsAt: new Date("2026-06-08T18:30:00.000Z"),
        requestedPartySize: 8,
        approximateCapacity: 20,
        tableDurationMinutes: 90,
        existingBookings: [
          {
            id: "booking_1",
            startsAt: new Date("2026-06-08T18:00:00.000Z"),
            partySize: 13,
            status: "confirmed",
          },
        ],
      }),
    ).toEqual({
      requiresApproval: true,
      overlappingPartySize: 13,
      projectedPartySize: 21,
    });
  });

  it("ignores bookings outside the table-duration window", () => {
    expect(
      evaluateBookingCapacity({
        requestedStartsAt: new Date("2026-06-08T20:00:00.000Z"),
        requestedPartySize: 8,
        approximateCapacity: 20,
        tableDurationMinutes: 90,
        existingBookings: [
          {
            id: "booking_1",
            startsAt: new Date("2026-06-08T18:00:00.000Z"),
            partySize: 20,
            status: "confirmed",
          },
        ],
      }).requiresApproval,
    ).toBe(false);
  });

  it("ignores cancelled and declined bookings", () => {
    expect(
      evaluateBookingCapacity({
        requestedStartsAt: new Date("2026-06-08T18:30:00.000Z"),
        requestedPartySize: 8,
        approximateCapacity: 20,
        tableDurationMinutes: 90,
        existingBookings: [
          {
            id: "booking_1",
            startsAt: new Date("2026-06-08T18:00:00.000Z"),
            partySize: 20,
            status: "cancelled",
          },
          {
            id: "booking_2",
            startsAt: new Date("2026-06-08T18:00:00.000Z"),
            partySize: 20,
            status: "declined",
          },
        ],
      }).requiresApproval,
    ).toBe(false);
  });

  it("ignores the current booking during amendment checks", () => {
    expect(
      evaluateBookingCapacity({
        requestedStartsAt: new Date("2026-06-08T18:30:00.000Z"),
        requestedPartySize: 8,
        approximateCapacity: 20,
        tableDurationMinutes: 90,
        ignoredBookingId: "booking_1",
        existingBookings: [
          {
            id: "booking_1",
            startsAt: new Date("2026-06-08T18:00:00.000Z"),
            partySize: 20,
            status: "confirmed",
          },
        ],
      }).requiresApproval,
    ).toBe(false);
  });
});
