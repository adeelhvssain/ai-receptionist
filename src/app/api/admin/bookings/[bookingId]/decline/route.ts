import { BookingApprovalError, declineBooking } from "@/server/bookings/approveBooking";

type BookingApprovalRouteContext = {
  params: Promise<{
    bookingId: string;
  }>;
};

export async function POST(
  _request: Request,
  context: BookingApprovalRouteContext,
): Promise<Response> {
  try {
    const params = await context.params;
    return Response.json(await declineBooking(params.bookingId));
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
