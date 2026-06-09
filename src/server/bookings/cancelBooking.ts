import type { BookingStatus } from "@prisma/client";

import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaBookingRepository,
  type BookingRepository,
} from "@/server/bookings/bookingRepository";
import { type AdminBookingSummary, toAdminBookingSummary } from "@/server/bookings/listBookings";
import { queuedBookingSmsService, type BookingSmsService } from "@/server/notifications/bookingSms";

const cancellableStatuses = new Set<BookingStatus>([
  "confirmed",
  "pending_approval",
  "needs_follow_up",
]);

export type BookingCancellationResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  booking: AdminBookingSummary;
};

export class BookingCancellationError extends Error {
  constructor(
    readonly code: "booking_not_found" | "booking_not_cancellable",
    message: string,
  ) {
    super(message);
    this.name = "BookingCancellationError";
  }
}

export async function cancelBooking(
  bookingId: string,
  repository: BookingRepository = prismaBookingRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  bookingSmsService: BookingSmsService = queuedBookingSmsService,
): Promise<BookingCancellationResponse> {
  const booking = await repository.getById({
    businessId: businessProfile.id,
    bookingId,
  });

  if (!booking) {
    throw new BookingCancellationError("booking_not_found", "Booking was not found");
  }

  if (!cancellableStatuses.has(booking.status)) {
    throw new BookingCancellationError(
      "booking_not_cancellable",
      "Only active bookings can be cancelled",
    );
  }

  const updatedBooking = await repository.updateStatus({
    businessId: businessProfile.id,
    bookingId,
    status: "cancelled",
  });

  await bookingSmsService.queue({
    purpose: "booking_cancelled",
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
