import type { SmsMessagePurpose } from "@prisma/client";

import type { SmsRepository } from "@/server/notifications/smsRepository";
import { prismaSmsRepository } from "@/server/notifications/smsRepository";

export type BookingSmsInput = {
  purpose: SmsMessagePurpose;
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  booking: {
    id: string;
    startsAt: Date;
    partySize: number;
  };
  customer: {
    id?: string;
    phoneNumber: string;
  };
};

export type BookingSmsService = {
  queue(input: BookingSmsInput): Promise<void>;
};

export const queuedBookingSmsService: BookingSmsService = {
  async queue(input) {
    await queueBookingSms(input);
  },
};

export const noopBookingSmsService: BookingSmsService = {
  async queue() {
    return undefined;
  },
};

export async function queueBookingSms(
  input: BookingSmsInput,
  repository: SmsRepository = prismaSmsRepository,
): Promise<void> {
  await repository.create({
    businessId: input.business.id,
    bookingId: input.booking.id,
    customerId: input.customer.id,
    toNumber: input.customer.phoneNumber,
    body: buildBookingSmsBody(input),
    purpose: input.purpose,
    status: "queued",
  });
}

export function buildBookingSmsBody(input: BookingSmsInput): string {
  const bookingTime = formatBookingTime(input.booking.startsAt, input.business.timeZone);
  const bookingSummary = `${bookingTime} for ${input.booking.partySize}`;

  if (input.purpose === "booking_pending_approval") {
    return `Thanks for your booking request at ${input.business.name} for ${bookingSummary}. We’ll confirm shortly.`;
  }

  if (input.purpose === "booking_approved") {
    return `Your table at ${input.business.name} is now confirmed for ${bookingSummary}.`;
  }

  if (input.purpose === "booking_declined") {
    return `Sorry, ${input.business.name} cannot confirm your booking request for ${bookingSummary}. Please call us if you’d like to discuss alternatives.`;
  }

  if (input.purpose === "booking_cancelled") {
    return `Your ${input.business.name} booking for ${bookingSummary} has been cancelled.`;
  }

  if (input.purpose === "booking_amended") {
    return `Your ${input.business.name} booking has been updated to ${bookingSummary}.`;
  }

  return `Your table at ${input.business.name} is confirmed for ${bookingSummary}.`;
}

function formatBookingTime(startsAt: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(startsAt);
}
