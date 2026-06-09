import { ZodError } from "zod";

import { BookingCreationError, createBookingPayload } from "@/server/bookings/createBooking";
import { rateLimitRequest } from "@/server/rateLimit";

export async function POST(request: Request): Promise<Response> {
  const rateLimitExceeded = rateLimitRequest(request, "publicBookings");

  if (rateLimitExceeded) {
    return rateLimitExceeded;
  }

  try {
    const payload: unknown = await request.json();
    return Response.json(await createBookingPayload(payload), { status: 201 });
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

    if (error instanceof BookingCreationError) {
      return Response.json(
        {
          error: error.code,
          message: error.message,
        },
        { status: 422 },
      );
    }

    if (error instanceof Error && error.message.includes("startsAt")) {
      return Response.json({ error: "invalid_request", message: error.message }, { status: 400 });
    }

    throw error;
  }
}
