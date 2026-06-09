import type { BookingStatus } from "@prisma/client";

import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaBookingRepository,
  type BookingRepository,
} from "@/server/bookings/bookingRepository";
import { type AdminBookingSummary, toAdminBookingSummary } from "@/server/bookings/listBookings";
import { queuedBookingSmsService, type BookingSmsService } from "@/server/notifications/bookingSms";

export type BookingApprovalAction = "approve" | "decline";

export type BookingApprovalResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  booking: AdminBookingSummary;
};

export class BookingApprovalError extends Error {
  constructor(
    readonly code: "booking_not_found" | "booking_not_pending_approval",
    message: string,
  ) {
    super(message);
    this.name = "BookingApprovalError";
  }
}

export async function approveBooking(
  bookingId: string,
  repository: BookingRepository = prismaBookingRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  bookingSmsService: BookingSmsService = queuedBookingSmsService,
): Promise<BookingApprovalResponse> {
  return updateBookingApprovalStatus(
    bookingId,
    "approve",
    repository,
    businessProfile,
    bookingSmsService,
  );
}

export async function declineBooking(
  bookingId: string,
  repository: BookingRepository = prismaBookingRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  bookingSmsService: BookingSmsService = queuedBookingSmsService,
): Promise<BookingApprovalResponse> {
  return updateBookingApprovalStatus(
    bookingId,
    "decline",
    repository,
    businessProfile,
    bookingSmsService,
  );
}

async function updateBookingApprovalStatus(
  bookingId: string,
  action: BookingApprovalAction,
  repository: BookingRepository,
  businessProfile: BusinessProfile,
  bookingSmsService: BookingSmsService,
): Promise<BookingApprovalResponse> {
  const booking = await repository.getById({
    businessId: businessProfile.id,
    bookingId,
  });

  if (!booking) {
    throw new BookingApprovalError("booking_not_found", "Booking was not found");
  }

  if (booking.status !== "pending_approval") {
    throw new BookingApprovalError(
      "booking_not_pending_approval",
      "Only pending approval bookings can be approved or declined",
    );
  }

  const updatedBooking = await repository.updateStatus({
    businessId: businessProfile.id,
    bookingId,
    status: mapActionToStatus(action),
  });

  await bookingSmsService.queue({
    purpose: action === "approve" ? "booking_approved" : "booking_declined",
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

function mapActionToStatus(action: BookingApprovalAction): BookingStatus {
  if (action === "approve") {
    return "confirmed";
  }

  return "declined";
}
