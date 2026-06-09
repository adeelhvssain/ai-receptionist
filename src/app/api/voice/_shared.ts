import { ZodError } from "zod";

import { getVoiceAuthConfigFromEnv, isVoiceToolRequestAuthorized } from "@/lib/voiceAuth";
import { BookingAmendmentError } from "@/server/bookings/amendBooking";
import { BookingCancellationError } from "@/server/bookings/cancelBooking";
import { BookingCreationError } from "@/server/bookings/createBooking";
import { rateLimitRequest } from "@/server/rateLimit";

export async function withVoiceToolAuth(
  request: Request,
  handler: () => Promise<Response> | Response,
): Promise<Response> {
  const rateLimitExceeded = rateLimitRequest(request, "voiceTools");

  if (rateLimitExceeded) {
    return rateLimitExceeded;
  }

  const config = getVoiceAuthConfigFromEnv();

  if (!config) {
    return Response.json(
      {
        error: "voice_auth_not_configured",
      },
      { status: 503 },
    );
  }

  if (!isVoiceToolRequestAuthorized(request, config)) {
    return Response.json(
      {
        error: "voice_auth_required",
      },
      { status: 401 },
    );
  }

  try {
    return await handler();
  } catch (error) {
    return mapVoiceToolError(error);
  }
}

function mapVoiceToolError(error: unknown): Response {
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

  if (error instanceof BookingAmendmentError) {
    return Response.json(
      {
        error: error.code,
        message: error.message,
      },
      { status: mapBookingAmendmentErrorToStatus(error) },
    );
  }

  if (error instanceof BookingCancellationError) {
    return Response.json(
      {
        error: error.code,
        message: error.message,
      },
      { status: error.code === "booking_not_found" ? 404 : 409 },
    );
  }

  if (error instanceof Error && error.message.includes("startsAt")) {
    return Response.json({ error: "invalid_request", message: error.message }, { status: 400 });
  }

  throw error;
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
