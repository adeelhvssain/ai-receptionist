import type { ApprovalReason, BookingStatus } from "@prisma/client";
import { z } from "zod";

import { approvalReasons, bookingDecisions, evaluateBookingRequest } from "@/lib/bookingRules";
import type { BusinessProfile } from "@/lib/businessProfile";
import { formatDateInTimeZone } from "@/lib/dateTime";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaBookingRepository,
  type BookingRepository,
  type PersistedBooking,
} from "@/server/bookings/bookingRepository";
import { queuedBookingSmsService, type BookingSmsService } from "@/server/notifications/bookingSms";

const createBookingPayloadSchema = z.object({
  customerName: z.string().min(1),
  startsAt: z.string().min(1),
  partySize: z.number().int().positive(),
  phoneNumber: z.string().min(1),
  notes: z.string().optional(),
});

export type CreateBookingResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  customer: {
    id: string;
    name: string;
    phoneNumber: string;
  };
  booking: {
    id: string;
    startsAt: string;
    businessDate: string;
    partySize: number;
    status: BookingStatus;
    decision: string;
    approvalReasons: ApprovalReason[];
    tableDurationMinutes: number;
    notes: string | null;
    createdAt: string;
  };
};

export class BookingCreationError extends Error {
  constructor(
    readonly code: "outside_opening_hours",
    message: string,
  ) {
    super(message);
    this.name = "BookingCreationError";
  }
}

export async function createBookingPayload(
  payload: unknown,
  repository: BookingRepository = prismaBookingRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  bookingSmsService: BookingSmsService = queuedBookingSmsService,
): Promise<CreateBookingResponse> {
  const parsedPayload = createBookingPayloadSchema.parse(payload);
  const startsAt = new Date(parsedPayload.startsAt);

  if (Number.isNaN(startsAt.getTime())) {
    throw new Error("startsAt must be a valid date-time");
  }

  const evaluation = evaluateBookingRequest(
    {
      customerName: parsedPayload.customerName,
      startsAt,
      partySize: parsedPayload.partySize,
      phoneNumber: parsedPayload.phoneNumber,
    },
    businessProfile.bookingPolicy,
  );

  if (evaluation.decision === bookingDecisions.rejectOutsideHours) {
    throw new BookingCreationError(
      "outside_opening_hours",
      "Booking cannot be created outside opening hours",
    );
  }

  const status = mapDecisionToStatus(evaluation.decision);
  const persistedBooking = await repository.create({
    business: businessProfile,
    customer: {
      name: parsedPayload.customerName,
      phoneNumber: parsedPayload.phoneNumber,
    },
    booking: {
      startsAt,
      businessDate: formatDateInTimeZone(startsAt, businessProfile.bookingPolicy.timeZone),
      partySize: parsedPayload.partySize,
      status,
      approvalReasons: evaluation.reasons.map(mapApprovalReason),
      notes: parsedPayload.notes,
    },
  });

  await bookingSmsService.queue({
    purpose: status === "confirmed" ? "booking_confirmed" : "booking_pending_approval",
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    booking: {
      id: persistedBooking.id,
      startsAt: persistedBooking.startsAt,
      partySize: persistedBooking.partySize,
    },
    customer: {
      id: persistedBooking.customerId,
      phoneNumber: parsedPayload.phoneNumber,
    },
  });

  return toCreateBookingResponse(
    persistedBooking,
    parsedPayload.customerName,
    parsedPayload.phoneNumber,
    evaluation.decision,
    businessProfile,
  );
}

function mapDecisionToStatus(decision: string): BookingStatus {
  if (decision === bookingDecisions.autoConfirm) {
    return "confirmed";
  }

  return "pending_approval";
}

function mapApprovalReason(reason: string): ApprovalReason {
  if (reason === approvalReasons.largeParty) {
    return "large_party";
  }

  return "special_event_date";
}

function toCreateBookingResponse(
  persistedBooking: PersistedBooking,
  customerName: string,
  phoneNumber: string,
  decision: string,
  businessProfile: BusinessProfile,
): CreateBookingResponse {
  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    customer: {
      id: persistedBooking.customerId,
      name: customerName,
      phoneNumber,
    },
    booking: {
      id: persistedBooking.id,
      startsAt: persistedBooking.startsAt.toISOString(),
      businessDate: persistedBooking.businessDate,
      partySize: persistedBooking.partySize,
      status: persistedBooking.status,
      decision,
      approvalReasons: persistedBooking.approvalReasons,
      tableDurationMinutes: businessProfile.bookingPolicy.tableDurationMinutes,
      notes: persistedBooking.notes,
      createdAt: persistedBooking.createdAt.toISOString(),
    },
  };
}
