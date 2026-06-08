import { cancelBooking, BookingCancellationError } from "@/server/bookings/cancelBooking";

type BookingCancellationRouteContext = {
  params: Promise<{
    bookingId: string;
  }>;
};

export async function POST(
  _request: Request,
  context: BookingCancellationRouteContext,
): Promise<Response> {
  try {
    const params = await context.params;
    return Response.json(await cancelBooking(params.bookingId));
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
