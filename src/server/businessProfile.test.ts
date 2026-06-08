import { describe, expect, it } from "vitest";

import { getBusinessProfileFromEnv } from "./businessProfile";

describe("getBusinessProfileFromEnv", () => {
  it("uses Purple Olive defaults when no env overrides are present", () => {
    const profile = getBusinessProfileFromEnv({});

    expect(profile.name).toBe("Purple Olive Liverpool");
    expect(profile.bookingPolicy.largePartyThreshold).toBe(8);
    expect(profile.bookingPolicy.openingHours[0]).toEqual({
      opensAt: "16:30",
      closesAt: "22:00",
    });
  });

  it("can configure a different business through environment variables", () => {
    const profile = getBusinessProfileFromEnv({
      BUSINESS_ID: "english-breakfast-cafe",
      BUSINESS_NAME: "English Breakfast Cafe",
      BUSINESS_ADDRESS: "1 High Street",
      BUSINESS_TIME_ZONE: "Europe/London",
      BOOKING_LARGE_PARTY_THRESHOLD: "5",
      BOOKING_TABLE_DURATION_MINUTES: "60",
      BOOKING_OPENING_HOURS_JSON: JSON.stringify({
        0: { opensAt: "08:00", closesAt: "14:00" },
        1: { opensAt: "07:00", closesAt: "15:00" },
      }),
      BOOKING_FIXED_APPROVAL_DATES_JSON: JSON.stringify([{ month: 12, day: 24 }]),
      BOOKING_REQUIRE_FRIDAYS_IN_DECEMBER: "false",
      BOOKING_REQUIRE_UK_MOTHERS_DAY: "false",
      BOOKING_REQUIRE_UK_FATHERS_DAY: "false",
      BUSINESS_FAQS_JSON: JSON.stringify([
        {
          question: "Do you serve veggie breakfasts?",
          answer: "Yes, veggie breakfasts are available.",
        },
      ]),
    });

    expect(profile).toMatchObject({
      id: "english-breakfast-cafe",
      name: "English Breakfast Cafe",
      address: "1 High Street",
      bookingPolicy: {
        largePartyThreshold: 5,
        tableDurationMinutes: 60,
        openingHours: {
          0: { opensAt: "08:00", closesAt: "14:00" },
          1: { opensAt: "07:00", closesAt: "15:00" },
        },
        specialEventRules: {
          fixedApprovalDates: [{ month: 12, day: 24 }],
          requireApprovalOnFridaysInDecember: false,
          requireApprovalOnUkMothersDay: false,
          requireApprovalOnUkFathersDay: false,
        },
      },
      faqs: [
        {
          question: "Do you serve veggie breakfasts?",
          answer: "Yes, veggie breakfasts are available.",
        },
      ],
    });
  });
});
