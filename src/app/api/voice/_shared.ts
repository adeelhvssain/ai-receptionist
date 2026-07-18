import { ZodError } from "zod";

import { getVoiceAuthConfigFromEnv, isVoiceToolRequestAuthorized } from "@/lib/voiceAuth";
import { BookingAmendmentError } from "@/server/bookings/amendBooking";
import { BookingCancellationError } from "@/server/bookings/cancelBooking";
import { BookingCreationError } from "@/server/bookings/createBooking";
import { BookingVerificationError } from "@/server/voice/bookingVerification";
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

  if (error instanceof BookingVerificationError) {
    return Response.json(
      {
        error: error.code,
        message: error.message,
      },
      { status: mapBookingVerificationErrorToStatus(error) },
    );
  }

  if (error instanceof Error && error.message.includes("startsAt")) {
    return Response.json({ error: "invalid_request", message: error.message }, { status: 400 });
  }

  throw error;
}

function mapBookingVerificationErrorToStatus(error: BookingVerificationError): number {
  if (
    error.code === "booking_verification_unavailable" ||
    error.code === "booking_verification_delivery_failed"
  ) {
    return 503;
  }

  if (error.code === "booking_verification_not_found") {
    return 404;
  }

  if (error.code === "booking_verification_expired") {
    return 410;
  }

  if (error.code === "booking_verification_invalid_code") {
    return 401;
  }

  if (error.code === "booking_verification_attempts_exceeded") {
    return 429;
  }

  if (error.code === "booking_verification_required") {
    return 403;
  }

  return 409;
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
