export const LIVERPOOL_TIME_ZONE = "Europe/London";
export const STANDARD_TABLE_DURATION_MINUTES = 90;
export const LARGE_PARTY_THRESHOLD = 8;
export const APPROXIMATE_RESTAURANT_CAPACITY = 100;

export const bookingDecisions = {
  autoConfirm: "auto_confirm",
  requiresApproval: "requires_approval",
  rejectOutsideHours: "reject_outside_hours",
} as const;

export type BookingDecision = (typeof bookingDecisions)[keyof typeof bookingDecisions];

export const approvalReasons = {
  largeParty: "large_party",
  specialEventDate: "special_event_date",
} as const;

export type ApprovalReason = (typeof approvalReasons)[keyof typeof approvalReasons];

export type BookingRequest = {
  customerName: string;
  startsAt: Date;
  partySize: number;
  phoneNumber: string;
};

export type BookingEvaluation = {
  decision: BookingDecision;
  reasons: ApprovalReason[];
};

type OpeningWindow = {
  opensAtMinutes: number;
  closesAtMinutes: number;
};

const openingHoursByWeekday: Record<number, OpeningWindow> = {
  0: { opensAtMinutes: toMinutes(16, 30), closesAtMinutes: toMinutes(22, 0) },
  1: { opensAtMinutes: toMinutes(17, 30), closesAtMinutes: toMinutes(22, 30) },
  2: { opensAtMinutes: toMinutes(17, 30), closesAtMinutes: toMinutes(22, 30) },
  3: { opensAtMinutes: toMinutes(17, 30), closesAtMinutes: toMinutes(22, 30) },
  4: { opensAtMinutes: toMinutes(17, 30), closesAtMinutes: toMinutes(22, 30) },
  5: { opensAtMinutes: toMinutes(17, 30), closesAtMinutes: toMinutes(22, 30) },
  6: { opensAtMinutes: toMinutes(17, 30), closesAtMinutes: toMinutes(22, 30) },
};

export function evaluateBookingRequest(request: BookingRequest): BookingEvaluation {
  validateBookingRequest(request);

  const localParts = getLiverpoolDateParts(request.startsAt);
  const openingWindow = openingHoursByWeekday[localParts.weekday];

  if (!openingWindow) {
    throw new Error(`No opening hours configured for weekday ${localParts.weekday}`);
  }

  const requestedMinutes = toMinutes(localParts.hour, localParts.minute);

  if (
    requestedMinutes < openingWindow.opensAtMinutes ||
    requestedMinutes > openingWindow.closesAtMinutes
  ) {
    return { decision: bookingDecisions.rejectOutsideHours, reasons: [] };
  }

  const reasons: ApprovalReason[] = [];

  if (request.partySize > LARGE_PARTY_THRESHOLD) {
    reasons.push(approvalReasons.largeParty);
  }

  if (isSpecialEventDate(localParts)) {
    reasons.push(approvalReasons.specialEventDate);
  }

  if (reasons.length > 0) {
    return { decision: bookingDecisions.requiresApproval, reasons };
  }

  return { decision: bookingDecisions.autoConfirm, reasons: [] };
}

export function isSpecialEventDate(
  requestedDate: Pick<LiverpoolDateParts, "year" | "month" | "day" | "weekday">,
): boolean {
  return (
    isFixedSpecialEventDate(requestedDate) ||
    isFridayInDecember(requestedDate) ||
    sameCalendarDate(requestedDate, mothersDay(requestedDate.year)) ||
    sameCalendarDate(requestedDate, fathersDay(requestedDate.year))
  );
}

export function mothersDay(year: number): CalendarDate {
  const easterSunday = westernEasterSunday(year);
  return dateFromUtcOrdinal(utcOrdinal(easterSunday) - 21);
}

export function fathersDay(year: number): CalendarDate {
  const juneFirst = { year, month: 6, day: 1 };
  const juneFirstWeekday = utcWeekday(juneFirst);
  const daysUntilSunday = (7 - juneFirstWeekday) % 7;
  return dateFromUtcOrdinal(utcOrdinal(juneFirst) + daysUntilSunday + 14);
}

type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

type LiverpoolDateParts = CalendarDate & {
  weekday: number;
  hour: number;
  minute: number;
};

function validateBookingRequest(request: BookingRequest): void {
  if (request.customerName.trim().length === 0) {
    throw new Error("customerName is required");
  }

  if (request.partySize < 1) {
    throw new Error("partySize must be at least 1");
  }

  if (request.phoneNumber.trim().length === 0) {
    throw new Error("phoneNumber is required");
  }
}

function getLiverpoolDateParts(date: Date): LiverpoolDateParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LIVERPOOL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const weekday = weekdayIndex(values.weekday);

  if (weekday === undefined) {
    throw new Error(`Could not parse weekday from ${values.weekday}`);
  }

  return {
    year: parseRequiredNumber(values.year, "year"),
    month: parseRequiredNumber(values.month, "month"),
    day: parseRequiredNumber(values.day, "day"),
    weekday,
    hour: parseRequiredNumber(values.hour, "hour"),
    minute: parseRequiredNumber(values.minute, "minute"),
  };
}

function weekdayIndex(weekday: string | undefined): number | undefined {
  const weekdays: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return weekday ? weekdays[weekday] : undefined;
}

function parseRequiredNumber(value: string | undefined, fieldName: string): number {
  if (!value) {
    throw new Error(`Could not parse ${fieldName}`);
  }

  return Number.parseInt(value, 10);
}

function isFixedSpecialEventDate(requestedDate: Pick<CalendarDate, "month" | "day">): boolean {
  const fixedMonthDays = new Set(["1-1", "2-14", "12-25", "12-26", "12-31"]);
  return fixedMonthDays.has(`${requestedDate.month}-${requestedDate.day}`);
}

function isFridayInDecember(requestedDate: Pick<LiverpoolDateParts, "month" | "weekday">): boolean {
  return requestedDate.month === 12 && requestedDate.weekday === 5;
}

function sameCalendarDate(left: CalendarDate, right: CalendarDate): boolean {
  return left.year === right.year && left.month === right.month && left.day === right.day;
}

function toMinutes(hour: number, minute: number): number {
  return hour * 60 + minute;
}

function westernEasterSunday(year: number): CalendarDate {
  const goldenYear = year % 19;
  const century = Math.floor(year / 100);
  const skippedLeapYears = Math.floor(century / 4);
  const centuryRemainder = century % 4;
  const correction = Math.floor((century + 8) / 25);
  const lunarCorrection = Math.floor((century - correction + 1) / 3);
  const epact = (19 * goldenYear + century - skippedLeapYears - lunarCorrection + 15) % 30;
  const leapAdjustment = year % 100;
  const leapAdjustmentQuarter = Math.floor(leapAdjustment / 4);
  const leapAdjustmentRemainder = leapAdjustment % 4;
  const weekdayOffset =
    (32 + 2 * centuryRemainder + 2 * leapAdjustmentQuarter - epact - leapAdjustmentRemainder) % 7;
  const paschalFullMoonAdjustment = Math.floor(
    (goldenYear + 11 * epact + 22 * weekdayOffset) / 451,
  );
  const month = Math.floor((epact + weekdayOffset - 7 * paschalFullMoonAdjustment + 114) / 31);
  const day = ((epact + weekdayOffset - 7 * paschalFullMoonAdjustment + 114) % 31) + 1;

  return { year, month, day };
}

function utcOrdinal(calendarDate: CalendarDate): number {
  return Math.floor(
    Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day) / 86_400_000,
  );
}

function dateFromUtcOrdinal(ordinal: number): CalendarDate {
  const date = new Date(ordinal * 86_400_000);

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function utcWeekday(calendarDate: CalendarDate): number {
  const date = new Date(Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day));
  return date.getUTCDay();
}
