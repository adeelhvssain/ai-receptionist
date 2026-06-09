import { describe, expect, it } from "vitest";

import type { AdminBookingSummary } from "./listBookings";
import { bookingsToCsv } from "./exportBookings";

function makeBooking(overrides: Partial<AdminBookingSummary> = {}): AdminBookingSummary {
  return {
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
    ...overrides,
  };
}

describe("bookingsToCsv", () => {
  it("exports bookings as CSV rows", () => {
    expect(bookingsToCsv([makeBooking()], "Europe/London")).toBe(
      [
        "Time,Name,Phone,Party Size,Status,Approval Reasons,Notes,Created At,Booking ID",
        '"08/06/2026, 18:00",Adeel,+447700900000,2,confirmed,,,"08/06/2026, 13:00",booking_123',
      ].join("\n"),
    );
  });

  it("escapes CSV values that contain commas, quotes, or newlines", () => {
    expect(
      bookingsToCsv(
        [
          makeBooking({
            customer: {
              id: "customer_123",
              name: 'Adeel "AJ", Jr',
              phoneNumber: "+447700900000",
            },
            notes: "Window table\nBirthday",
            approvalReasons: ["large_party", "special_event_date"],
          }),
        ],
        "Europe/London",
      ),
    ).toContain(
      '"Adeel ""AJ"", Jr",+447700900000,2,confirmed,large_party; special_event_date,"Window table\nBirthday"',
    );
  });

  it("exports just headers when there are no bookings", () => {
    expect(bookingsToCsv([], "Europe/London")).toBe(
      "Time,Name,Phone,Party Size,Status,Approval Reasons,Notes,Created At,Booking ID",
    );
  });
});
