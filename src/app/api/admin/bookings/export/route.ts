import { ZodError } from "zod";

import { exportBookingsCsvPayload } from "@/server/bookings/exportBookings";

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const exportPayload = await exportBookingsCsvPayload({
      date: url.searchParams.get("date") ?? undefined,
    });

    return new Response(exportPayload.csv, {
      headers: {
        "Content-Disposition": `attachment; filename="${exportPayload.filename}"`,
        "Content-Type": "text/csv; charset=utf-8",
      },
    });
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
