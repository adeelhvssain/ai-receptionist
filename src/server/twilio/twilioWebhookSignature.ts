import { createHmac, timingSafeEqual } from "node:crypto";

type TwilioWebhookEnv = Record<string, string | undefined>;

export type TwilioWebhookConfig = {
  authToken: string;
  publicBaseUrl?: string;
};

export function getTwilioWebhookConfigFromEnv(
  env: TwilioWebhookEnv = process.env,
): TwilioWebhookConfig | null {
  const authToken = env.TWILIO_AUTH_TOKEN;

  if (!authToken) {
    return null;
  }

  return {
    authToken,
    publicBaseUrl: env.TWILIO_WEBHOOK_BASE_URL,
  };
}

export function validateTwilioFormRequest(input: {
  authToken: string;
  requestUrl: string;
  signature: string | null;
  formData: URLSearchParams;
  publicBaseUrl?: string;
}): boolean {
  if (!input.signature) {
    return false;
  }

  const signedUrl = buildSignedUrl(input.requestUrl, input.publicBaseUrl);
  const expectedSignature = createHmac("sha1", input.authToken)
    .update(buildSignaturePayload(signedUrl, input.formData))
    .digest("base64");

  return timingSafeStringEqual(input.signature, expectedSignature);
}

function buildSignaturePayload(url: string, formData: URLSearchParams): string {
  const sortedParameters = [...formData.entries()].sort(([leftName], [rightName]) =>
    leftName.localeCompare(rightName),
  );

  return sortedParameters.reduce(
    (payload, [parameterName, value]) => `${payload}${parameterName}${value}`,
    url,
  );
}

function buildSignedUrl(requestUrl: string, publicBaseUrl: string | undefined): string {
  if (!publicBaseUrl) {
    return requestUrl;
  }

  const request = new URL(requestUrl);
  const base = new URL(publicBaseUrl);
  base.pathname = request.pathname;
  base.search = request.search;

  return base.toString();
}

function timingSafeStringEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}
