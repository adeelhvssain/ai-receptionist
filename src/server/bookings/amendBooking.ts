import type { ApprovalReason, BookingStatus } from "@prisma/client";
import { z } from "zod";

import { approvalReasons, bookingDecisions, evaluateBookingRequest } from "@/lib/bookingRules";
import type { BusinessProfile } from "@/lib/businessProfile";
import { formatDateInTimeZone } from "@/lib/dateTime";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaBookingRepository,
  type BookingRepository,
} from "@/server/bookings/bookingRepository";
import { evaluateBookingCapacity } from "@/server/bookings/capacity";
import { type AdminBookingSummary, toAdminBookingSummary } from "@/server/bookings/listBookings";
import { queuedBookingSmsService, type BookingSmsService } from "@/server/notifications/bookingSms";

const amendBookingPayloadSchema = z.object({
  startsAt: z.string().min(1),
  partySize: z.number().int().positive(),
  notes: z.string().nullable().optional(),
});

const amendableStatuses = new Set<BookingStatus>([
  "confirmed",
  "pending_approval",
  "needs_follow_up",
]);

export type AmendBookingResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  booking: AdminBookingSummary;
};

export class BookingAmendmentError extends Error {
  constructor(
    readonly code: "booking_not_found" | "booking_not_amendable" | "outside_opening_hours",
    message: string,
  ) {
    super(message);
    this.name = "BookingAmendmentError";
  }
}

export async function amendBooking(
  bookingId: string,
  payload: unknown,
  repository: BookingRepository = prismaBookingRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  bookingSmsService: BookingSmsService = queuedBookingSmsService,
): Promise<AmendBookingResponse> {
  const parsedPayload = amendBookingPayloadSchema.parse(payload);
  const startsAt = new Date(parsedPayload.startsAt);

  if (Number.isNaN(startsAt.getTime())) {
    throw new Error("startsAt must be a valid date-time");
  }

  const booking = await repository.getById({
    businessId: businessProfile.id,
    bookingId,
  });

  if (!booking) {
    throw new BookingAmendmentError("booking_not_found", "Booking was not found");
  }

  if (!amendableStatuses.has(booking.status)) {
    throw new BookingAmendmentError("booking_not_amendable", "Only active bookings can be amended");
  }

  const evaluation = evaluateBookingRequest(
    {
      customerName: booking.customer.name,
      startsAt,
      partySize: parsedPayload.partySize,
      phoneNumber: booking.customer.phoneNumber,
    },
    businessProfile.bookingPolicy,
  );

  if (evaluation.decision === bookingDecisions.rejectOutsideHours) {
    throw new BookingAmendmentError(
      "outside_opening_hours",
      "Booking cannot be amended outside opening hours",
    );
  }

  const businessDate = formatDateInTimeZone(startsAt, businessProfile.bookingPolicy.timeZone);
  const existingBookings = await repository.listByBusinessDate({
    businessId: businessProfile.id,
    businessDate,
  });
  const capacityEvaluation = evaluateBookingCapacity({
    requestedStartsAt: startsAt,
    requestedPartySize: parsedPayload.partySize,
    existingBookings,
    tableDurationMinutes: businessProfile.bookingPolicy.tableDurationMinutes,
    approximateCapacity: businessProfile.bookingPolicy.approximateCapacity,
    ignoredBookingId: bookingId,
  });
  const approvalReasonInputs = [...evaluation.reasons];

  if (capacityEvaluation.requiresApproval) {
    approvalReasonInputs.push(approvalReasons.capacityLimit);
  }

  const decision =
    approvalReasonInputs.length > 0 ? bookingDecisions.requiresApproval : evaluation.decision;

  const updatedBooking = await repository.updateDetails({
    businessId: businessProfile.id,
    bookingId,
    startsAt,
    businessDate,
    partySize: parsedPayload.partySize,
    status: mapDecisionToStatus(decision),
    approvalReasons: approvalReasonInputs.map(mapApprovalReason),
    notes: parsedPayload.notes ?? null,
  });

  await bookingSmsService.queue({
    purpose:
      updatedBooking.status === "pending_approval" ? "booking_pending_approval" : "booking_amended",
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    booking: {
      id: updatedBooking.id,
      startsAt: updatedBooking.startsAt,
      partySize: updatedBooking.partySize,
    },
    customer: {
      id: updatedBooking.customer.id,
      phoneNumber: updatedBooking.customer.phoneNumber,
    },
  });

  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    booking: toAdminBookingSummary(updatedBooking),
  };
}

function mapDecisionToStatus(decision: string): BookingStatus {
  if (decision === bookingDecisions.autoConfirm) {
    return "confirmed";
  }

  return "pending_approval";
}

function mapApprovalReason(reason: string): ApprovalReason {
  if (reason === approvalReasons.capacityLimit) {
    return "capacity_limit";
  }

  if (reason === approvalReasons.largeParty) {
    return "large_party";
  }

  return "special_event_date";
}
