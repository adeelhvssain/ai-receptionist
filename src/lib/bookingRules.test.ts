import { describe, expect, it } from "vitest";

import {
  approvalReasons,
  bookingDecisions,
  evaluateBookingRequest,
  fathersDay,
  isSpecialEventDate,
  mothersDay,
  type BookingRequest,
} from "./bookingRules";
import { purpleOliveBusinessProfile, type BookingPolicy } from "./businessProfile";

function makeRequest(startsAt: string, partySize = 2): BookingRequest {
  return {
    customerName: "Adeel",
    startsAt: new Date(startsAt),
    partySize,
    phoneNumber: "+447700900000",
  };
}

describe("evaluateBookingRequest", () => {
  it("auto-confirms a standard weekday booking", () => {
    const evaluation = evaluateBookingRequest(makeRequest("2026-06-08T18:00:00+01:00"));

    expect(evaluation).toEqual({
      decision: bookingDecisions.autoConfirm,
      reasons: [],
    });
  });

  it("uses the earlier Sunday opening hours", () => {
    const evaluation = evaluateBookingRequest(makeRequest("2026-06-14T16:45:00+01:00"));

    expect(evaluation.decision).toBe(bookingDecisions.autoConfirm);
  });

  it("rejects bookings before opening", () => {
    const evaluation = evaluateBookingRequest(makeRequest("2026-06-08T17:00:00+01:00"));

    expect(evaluation.decision).toBe(bookingDecisions.rejectOutsideHours);
  });

  it("rejects bookings after closing", () => {
    const evaluation = evaluateBookingRequest(makeRequest("2026-06-08T22:45:00+01:00"));

    expect(evaluation.decision).toBe(bookingDecisions.rejectOutsideHours);
  });

  it("requires approval for parties larger than eight", () => {
    const evaluation = evaluateBookingRequest(makeRequest("2026-06-08T18:00:00+01:00", 9));

    expect(evaluation).toEqual({
      decision: bookingDecisions.requiresApproval,
      reasons: [approvalReasons.largeParty],
    });
  });

  it.each([
    "2026-01-01T18:00:00+00:00",
    "2026-02-14T18:00:00+00:00",
    "2026-12-25T18:00:00+00:00",
    "2026-12-26T18:00:00+00:00",
    "2026-12-31T18:00:00+00:00",
    "2026-12-04T18:00:00+00:00",
  ])("requires approval for special-event date %s", (startsAt) => {
    const evaluation = evaluateBookingRequest(makeRequest(startsAt));

    expect(evaluation).toEqual({
      decision: bookingDecisions.requiresApproval,
      reasons: [approvalReasons.specialEventDate],
    });
  });

  it("returns multiple approval reasons when several rules match", () => {
    const evaluation = evaluateBookingRequest(makeRequest("2026-12-04T18:00:00+00:00", 12));

    expect(evaluation).toEqual({
      decision: bookingDecisions.requiresApproval,
      reasons: [approvalReasons.largeParty, approvalReasons.specialEventDate],
    });
  });

  it("validates required booking fields", () => {
    expect(() => evaluateBookingRequest(makeRequest("2026-06-08T18:00:00+01:00", 0))).toThrow(
      "partySize",
    );

    expect(() =>
      evaluateBookingRequest({
        ...makeRequest("2026-06-08T18:00:00+01:00"),
        customerName: " ",
      }),
    ).toThrow("customerName");

    expect(() =>
      evaluateBookingRequest({
        ...makeRequest("2026-06-08T18:00:00+01:00"),
        phoneNumber: " ",
      }),
    ).toThrow("phoneNumber");
  });
});

describe("special event helpers", () => {
  it("calculates UK Mother's Day and Father's Day", () => {
    expect(mothersDay(2026)).toEqual({ year: 2026, month: 3, day: 15 });
    expect(fathersDay(2026)).toEqual({ year: 2026, month: 6, day: 21 });
    expect(isSpecialEventDate({ ...mothersDay(2026), weekday: 0 })).toBe(true);
    expect(isSpecialEventDate({ ...fathersDay(2026), weekday: 0 })).toBe(true);
  });

  it("does not flag ordinary dates as special events", () => {
    expect(isSpecialEventDate({ year: 2026, month: 6, day: 8, weekday: 1 })).toBe(false);
  });

  it("can disable restaurant-specific seasonal approval rules", () => {
    const policy: BookingPolicy = {
      ...purpleOliveBusinessProfile.bookingPolicy,
      specialEventRules: {
        fixedApprovalDates: [],
        requireApprovalOnFridaysInDecember: false,
        requireApprovalOnUkMothersDay: false,
        requireApprovalOnUkFathersDay: false,
      },
    };

    expect(isSpecialEventDate({ year: 2026, month: 12, day: 4, weekday: 5 }, policy)).toBe(false);
  });
});
