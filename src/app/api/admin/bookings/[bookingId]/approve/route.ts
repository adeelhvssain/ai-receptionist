import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { approveBooking, BookingApprovalError } from "@/server/bookings/approveBooking";

type BookingApprovalRouteContext = {
  params: Promise<{
    bookingId: string;
  }>;
};

export async function POST(
  request: Request,
  context: BookingApprovalRouteContext,
): Promise<Response> {
  try {
    const params = await context.params;
    const response = await approveBooking(params.bookingId);

    await recordAdminAuditEvent(request, {
      action: "booking_approved",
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
    if (error instanceof BookingApprovalError) {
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
