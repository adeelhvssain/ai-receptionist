import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { cancelBooking, BookingCancellationError } from "@/server/bookings/cancelBooking";

type BookingCancellationRouteContext = {
  params: Promise<{
    bookingId: string;
  }>;
};

export async function POST(
  request: Request,
  context: BookingCancellationRouteContext,
): Promise<Response> {
  try {
    const params = await context.params;
    const response = await cancelBooking(params.bookingId);

    await recordAdminAuditEvent(request, {
      action: "booking_cancelled",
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
    if (error instanceof BookingCancellationError) {
      return Response.json(
        {
          error: error.code,
          message: error.message,
        },
        { status: error.code === "booking_not_found" ? 404 : 409 },
      );
    }

    throw error;
  }
}
