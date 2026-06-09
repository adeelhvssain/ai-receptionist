import { ZodError } from "zod";

import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { amendBooking, BookingAmendmentError } from "@/server/bookings/amendBooking";

type BookingRouteContext = {
  params: Promise<{
    bookingId: string;
  }>;
};

export async function PATCH(request: Request, context: BookingRouteContext): Promise<Response> {
  try {
    const params = await context.params;
    const payload: unknown = await request.json();
    const response = await amendBooking(params.bookingId, payload);

    await recordAdminAuditEvent(request, {
      action: "booking_amended",
      entityType: "booking",
      entityId: params.bookingId,
      metadata: {
        businessDate: response.booking.businessDate,
        partySize: response.booking.partySize,
        status: response.booking.status,
      },
    });

    return Response.json(response);
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: "invalid_request",
          issues: error.issues,
        },
        { status: 400 },
      );
    }

    if (error instanceof BookingAmendmentError) {
      return Response.json(
        {
          error: error.code,
          message: error.message,
        },
        { status: mapBookingAmendmentErrorToStatus(error) },
      );
    }

    if (error instanceof Error && error.message.includes("startsAt")) {
      return Response.json({ error: "invalid_request", message: error.message }, { status: 400 });
    }

    throw error;
  }
}

function mapBookingAmendmentErrorToStatus(error: BookingAmendmentError): number {
  if (error.code === "booking_not_found") {
    return 404;
  }

  if (error.code === "outside_opening_hours") {
    return 422;
  }

  return 409;
}
