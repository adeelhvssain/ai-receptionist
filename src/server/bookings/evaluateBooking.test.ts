import { describe, expect, it } from "vitest";

import { bookingDecisions } from "@/lib/bookingRules";
import { purpleOliveBusinessProfile, type BusinessProfile } from "@/lib/businessProfile";

import { evaluateBookingPayload } from "./evaluateBooking";

const alternateBusinessProfile: BusinessProfile = {
  ...purpleOliveBusinessProfile,
  id: "alternate-business",
  name: "Alternate Business",
  bookingPolicy: {
    ...purpleOliveBusinessProfile.bookingPolicy,
    openingHours: {
      1: { opensAt: "07:00", closesAt: "15:00" },
    },
    tableDurationMinutes: 60,
    largePartyThreshold: 5,
    specialEventRules: {
      fixedApprovalDates: [],
      requireApprovalOnFridaysInDecember: false,
      requireApprovalOnUkMothersDay: false,
      requireApprovalOnUkFathersDay: false,
    },
  },
};

describe("evaluateBookingPayload", () => {
  it("returns a SaaS-shaped response for the active business", () => {
    const response = evaluateBookingPayload(
      {
        customerName: "Sam",
        startsAt: "2026-06-08T08:30:00+01:00",
        partySize: 4,
        phoneNumber: "+447700900000",
      },
      alternateBusinessProfile,
    );

    expect(response).toEqual({
      business: {
        id: "alternate-business",
        name: "Alternate Business",
        timeZone: "Europe/London",
      },
      booking: {
        decision: bookingDecisions.autoConfirm,
        reasons: [],
        tableDurationMinutes: 60,
      },
    });
  });

  it("uses the configured approval threshold", () => {
    const response = evaluateBookingPayload(
      {
        customerName: "Sam",
        startsAt: "2026-06-08T08:30:00+01:00",
        partySize: 6,
        phoneNumber: "+447700900000",
      },
      alternateBusinessProfile,
    );

    expect(response.booking.decision).toBe(bookingDecisions.requiresApproval);
    expect(response.booking.reasons).toEqual(["large_party"]);
  });

  it("rejects invalid date-times", () => {
    expect(() =>
      evaluateBookingPayload(
        {
          customerName: "Sam",
          startsAt: "not-a-date",
          partySize: 2,
          phoneNumber: "+447700900000",
        },
        alternateBusinessProfile,
      ),
    ).toThrow("startsAt");
  });
});
