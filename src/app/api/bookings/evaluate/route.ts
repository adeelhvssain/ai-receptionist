import { ZodError } from "zod";

import { evaluateBookingPayload } from "@/server/bookings/evaluateBooking";

export async function POST(request: Request): Promise<Response> {
  try {
    const payload: unknown = await request.json();
    return Response.json(evaluateBookingPayload(payload));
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

    if (error instanceof Error && error.message.includes("startsAt")) {
      return Response.json({ error: "invalid_request", message: error.message }, { status: 400 });
    }

    throw error;
  }
}
