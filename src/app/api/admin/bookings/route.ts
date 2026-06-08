import { ZodError } from "zod";

import { listBookingsPayload } from "@/server/bookings/listBookings";

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    return Response.json(
      await listBookingsPayload({
        date: url.searchParams.get("date") ?? undefined,
      }),
    );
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

    throw error;
  }
}
