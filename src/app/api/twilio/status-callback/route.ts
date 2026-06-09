import { ZodError } from "zod";

import { recordCallStatusCallback } from "@/server/twilio/recordCallStatusCallback";
import {
  getTwilioWebhookConfigFromEnv,
  validateTwilioFormRequest,
} from "@/server/twilio/twilioWebhookSignature";
import { rateLimitRequest } from "@/server/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const rateLimitExceeded = rateLimitRequest(request, "twilioCallbacks");

  if (rateLimitExceeded) {
    return rateLimitExceeded;
  }

  const config = getTwilioWebhookConfigFromEnv();

  if (!config) {
    return Response.json(
      {
        error: "twilio_webhook_not_configured",
      },
      { status: 503 },
    );
  }

  const formData = new URLSearchParams(await request.text());
  const isValidTwilioRequest = validateTwilioFormRequest({
    authToken: config.authToken,
    publicBaseUrl: config.publicBaseUrl,
    requestUrl: request.url,
    signature: request.headers.get("x-twilio-signature"),
    formData,
  });

  if (!isValidTwilioRequest) {
    return Response.json(
      {
        error: "invalid_twilio_signature",
      },
      { status: 401 },
    );
  }

  try {
    return Response.json(await recordCallStatusCallback(formData));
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
