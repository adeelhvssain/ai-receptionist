import type { ApprovalReason, BookingStatus } from "@prisma/client";
import { z } from "zod";

import type { BusinessProfile } from "@/lib/businessProfile";
import { formatDateInTimeZone } from "@/lib/dateTime";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaBookingRepository,
  type BookingRepository,
  type ListedBooking,
} from "@/server/bookings/bookingRepository";

const listBookingsPayloadSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type AdminBookingSummary = {
  id: string;
  startsAt: string;
  businessDate: string;
  partySize: number;
  status: BookingStatus;
  approvalReasons: ApprovalReason[];
  notes: string | null;
  createdAt: string;
  customer: {
    id: string;
    name: string;
    phoneNumber: string;
  };
};

export type ListBookingsResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  date: string;
  bookings: AdminBookingSummary[];
};

export async function listBookingsPayload(
  payload: unknown,
  repository: BookingRepository = prismaBookingRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
  now: Date = new Date(),
): Promise<ListBookingsResponse> {
  const parsedPayload = listBookingsPayloadSchema.parse(payload);
  const businessDate =
    parsedPayload.date ?? formatDateInTimeZone(now, businessProfile.bookingPolicy.timeZone);

  const bookings = await repository.listByBusinessDate({
    businessId: businessProfile.id,
    businessDate,
  });

  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    date: businessDate,
    bookings: bookings.map(toAdminBookingSummary),
  };
}

export function toAdminBookingSummary(booking: ListedBooking): AdminBookingSummary {
  return {
    id: booking.id,
    startsAt: booking.startsAt.toISOString(),
    businessDate: booking.businessDate,
    partySize: booking.partySize,
    status: booking.status,
    approvalReasons: booking.approvalReasons,
    notes: booking.notes,
    createdAt: booking.createdAt.toISOString(),
    customer: booking.customer,
  };
}
