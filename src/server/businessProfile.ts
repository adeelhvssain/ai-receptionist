import { z } from "zod";

import {
  purpleOliveBusinessProfile,
  type BookingPolicy,
  type BusinessProfile,
  type Weekday,
} from "@/lib/businessProfile";

type BusinessProfileEnv = Record<string, string | undefined>;

const weekdaySchema = z.coerce
  .number()
  .int()
  .min(0)
  .max(6)
  .transform((value): Weekday => value as Weekday);

const openingWindowSchema = z.object({
  opensAt: z.string().regex(/^\d{2}:\d{2}$/),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/),
});

const openingHoursSchema = z.record(weekdaySchema, openingWindowSchema);

const monthDaySchema = z.object({
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
});

const faqsSchema = z.array(
  z.object({
    question: z.string().min(1),
    answer: z.string().min(1),
  }),
);

export function getBusinessProfileFromEnv(env: BusinessProfileEnv = process.env): BusinessProfile {
  return {
    ...purpleOliveBusinessProfile,
    id: env.BUSINESS_ID ?? purpleOliveBusinessProfile.id,
    name: env.BUSINESS_NAME ?? purpleOliveBusinessProfile.name,
    address: env.BUSINESS_ADDRESS ?? purpleOliveBusinessProfile.address,
    phoneNumber: env.BUSINESS_PHONE_NUMBER ?? purpleOliveBusinessProfile.phoneNumber,
    bookingPolicy: getBookingPolicyFromEnv(env),
    faqs: readJsonEnv(env.BUSINESS_FAQS_JSON, faqsSchema, purpleOliveBusinessProfile.faqs),
  };
}

function getBookingPolicyFromEnv(env: BusinessProfileEnv): BookingPolicy {
  const defaultPolicy = purpleOliveBusinessProfile.bookingPolicy;

  return {
    ...defaultPolicy,
    timeZone: env.BUSINESS_TIME_ZONE ?? defaultPolicy.timeZone,
    openingHours: readJsonEnv(env.BOOKING_OPENING_HOURS_JSON, openingHoursSchema, {
      ...defaultPolicy.openingHours,
    }),
    tableDurationMinutes: readIntegerEnv(
      env.BOOKING_TABLE_DURATION_MINUTES,
      defaultPolicy.tableDurationMinutes,
    ),
    largePartyThreshold: readIntegerEnv(
      env.BOOKING_LARGE_PARTY_THRESHOLD,
      defaultPolicy.largePartyThreshold,
    ),
    approximateCapacity: readIntegerEnv(
      env.BOOKING_APPROXIMATE_CAPACITY,
      defaultPolicy.approximateCapacity,
    ),
    specialEventRules: {
      ...defaultPolicy.specialEventRules,
      fixedApprovalDates: readJsonEnv(
        env.BOOKING_FIXED_APPROVAL_DATES_JSON,
        z.array(monthDaySchema),
        defaultPolicy.specialEventRules.fixedApprovalDates,
      ),
      requireApprovalOnFridaysInDecember: readBooleanEnv(
        env.BOOKING_REQUIRE_FRIDAYS_IN_DECEMBER,
        defaultPolicy.specialEventRules.requireApprovalOnFridaysInDecember,
      ),
      requireApprovalOnUkMothersDay: readBooleanEnv(
        env.BOOKING_REQUIRE_UK_MOTHERS_DAY,
        defaultPolicy.specialEventRules.requireApprovalOnUkMothersDay,
      ),
      requireApprovalOnUkFathersDay: readBooleanEnv(
        env.BOOKING_REQUIRE_UK_FATHERS_DAY,
        defaultPolicy.specialEventRules.requireApprovalOnUkFathersDay,
      ),
    },
  };
}

function readJsonEnv<T>(rawValue: string | undefined, schema: z.ZodType<T>, fallback: T): T {
  if (!rawValue) {
    return fallback;
  }

  const parsedJson: unknown = JSON.parse(rawValue);
  return schema.parse(parsedJson);
}

function readIntegerEnv(rawValue: string | undefined, fallback: number): number {
  if (!rawValue) {
    return fallback;
  }

  return z.coerce.number().int().positive().parse(rawValue);
}

function readBooleanEnv(rawValue: string | undefined, fallback: boolean): boolean {
  if (!rawValue) {
    return fallback;
  }

  return z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .parse(rawValue);
}
