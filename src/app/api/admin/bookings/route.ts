import { ZodError } from "zod";

import { recordAdminAuditEvent } from "@/server/adminAudit/recordAdminAuditLog";
import { BookingCreationError, createBookingPayload } from "@/server/bookings/createBooking";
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

export async function POST(request: Request): Promise<Response> {
  try {
    const payload: unknown = await request.json();
    const response = await createBookingPayload(payload);

    await recordAdminAuditEvent(request, {
      action: "booking_created",
      entityType: "booking",
      entityId: response.booking.id,
      metadata: {
        businessDate: response.booking.businessDate,
        partySize: response.booking.partySize,
        status: response.booking.status,
      },
    });

    return Response.json(response, { status: 201 });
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
