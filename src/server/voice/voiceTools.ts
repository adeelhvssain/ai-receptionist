import { z } from "zod";

import { evaluateBookingPayload } from "@/server/bookings/evaluateBooking";
import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import { createBookingPayload } from "@/server/bookings/createBooking";
import { amendBooking } from "@/server/bookings/amendBooking";
import { cancelBooking } from "@/server/bookings/cancelBooking";
import {
  consumeBookingVerification,
  requestBookingVerification,
  verifyBookingVerification,
} from "@/server/voice/bookingVerification";
import { getOwnerPhoneNumberFromEnv } from "@/server/voice/voiceRuntime";
import {
  prismaVoiceBookingLookupRepository,
  type VoiceBookingLookup,
  type VoiceBookingLookupRepository,
} from "@/server/voice/voiceBookingLookupRepository";

const findVoiceBookingsPayloadSchema = z.object({
  phoneNumber: z.string().min(1),
  businessDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  limit: z.number().int().positive().max(5).optional(),
});

const escalateVoiceCallPayloadSchema = z.object({
  reason: z.enum(["large_party", "complaint", "unclear_request", "other"]),
  summary: z.string().min(1).max(1000),
  callerPhoneNumber: z.string().min(1).optional(),
});

export type VoiceBookingSummary = {
  bookingId: string;
  startsAt: string;
  businessDate: string;
  partySize: number;
  status: string;
  approvalReasons: string[];
  notes: string | null;
};

export function getVoiceBusinessContext(
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
) {
  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      address: businessProfile.address,
      phoneNumber: businessProfile.phoneNumber ?? null,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    bookingPolicy: {
      openingHours: businessProfile.bookingPolicy.openingHours,
      tableDurationMinutes: businessProfile.bookingPolicy.tableDurationMinutes,
      largePartyThreshold: businessProfile.bookingPolicy.largePartyThreshold,
      approximateCapacity: businessProfile.bookingPolicy.approximateCapacity,
    },
    faqs: businessProfile.faqs,
  };
}

export function checkVoiceBooking(payload: unknown) {
  return evaluateBookingPayload(payload);
}

export async function createVoiceBooking(payload: unknown) {
  const response = await createBookingPayload(payload);

  return {
    business: response.business,
    booking: {
      startsAt: response.booking.startsAt,
      businessDate: response.booking.businessDate,
      partySize: response.booking.partySize,
      status: response.booking.status,
      decision: response.booking.decision,
      approvalReasons: response.booking.approvalReasons,
      tableDurationMinutes: response.booking.tableDurationMinutes,
      notes: response.booking.notes,
    },
  };
}

export async function requestVoiceBookingVerification(payload: unknown) {
  return requestBookingVerification(payload);
}

export async function verifyVoiceBooking(payload: unknown) {
  return verifyBookingVerification(payload);
}

export async function amendVoiceBooking(
  bookingId: string,
  verificationToken: string,
  payload: unknown,
) {
  await consumeBookingVerification({
    bookingId,
    purpose: "amend",
    verificationToken,
  });
  const response = await amendBooking(bookingId, payload);

  return toVoiceBookingMutationResponse(response);
}

export async function cancelVoiceBooking(bookingId: string, verificationToken: string) {
  await consumeBookingVerification({
    bookingId,
    purpose: "cancel",
    verificationToken,
  });
  const response = await cancelBooking(bookingId);

  return toVoiceBookingMutationResponse(response);
}

export async function findVoiceBookings(
  payload: unknown,
  repository: VoiceBookingLookupRepository = prismaVoiceBookingLookupRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  now: Date = new Date(),
) {
  const parsedPayload = findVoiceBookingsPayloadSchema.parse(payload);
  const bookings = await repository.listActiveByPhoneNumber({
    businessId: businessProfile.id,
    phoneNumber: parsedPayload.phoneNumber,
    businessDate: parsedPayload.businessDate,
    limit: parsedPayload.limit ?? 5,
    now,
  });

  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    lookup: {
      maskedPhoneNumber: maskPhoneNumber(parsedPayload.phoneNumber),
      businessDate: parsedPayload.businessDate ?? null,
      matchCount: bookings.length,
    },
    bookings: bookings.map(toVoiceBookingSummary),
  };
}

export function escalateVoiceCall(payload: unknown) {
  const parsedPayload = escalateVoiceCallPayloadSchema.parse(payload);
  const ownerPhoneNumber = getOwnerPhoneNumberFromEnv();

  return {
    escalation: {
      required: true,
      reason: parsedPayload.reason,
      summary: parsedPayload.summary,
      callerPhoneNumber: parsedPayload.callerPhoneNumber ?? null,
      ownerPhoneNumber,
      canTransfer: Boolean(ownerPhoneNumber),
    },
  };
}

function toVoiceBookingSummary(booking: VoiceBookingLookup): VoiceBookingSummary {
  return {
    bookingId: booking.id,
    startsAt: booking.startsAt.toISOString(),
    businessDate: booking.businessDate,
    partySize: booking.partySize,
    status: booking.status,
    approvalReasons: booking.approvalReasons,
    notes: booking.notes,
  };
}

function maskPhoneNumber(phoneNumber: string): string {
  const visibleDigits = phoneNumber.replace(/\D/g, "").slice(-4);
  return visibleDigits ? `ending ${visibleDigits}` : "the supplied phone number";
}

function toVoiceBookingMutationResponse(response: {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  booking: {
    startsAt: string;
    businessDate: string;
    partySize: number;
    status: string;
    approvalReasons: string[];
    notes: string | null;
  };
}) {
  return {
    business: response.business,
    booking: {
      startsAt: response.booking.startsAt,
      businessDate: response.booking.businessDate,
      partySize: response.booking.partySize,
      status: response.booking.status,
      approvalReasons: response.booking.approvalReasons,
      notes: response.booking.notes,
    },
  };
}
