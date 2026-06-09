import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { getTwilioWebhookConfigFromEnv, validateTwilioFormRequest } from "./twilioWebhookSignature";

describe("getTwilioWebhookConfigFromEnv", () => {
  it("returns null when the Twilio auth token is missing", () => {
    expect(getTwilioWebhookConfigFromEnv({})).toBeNull();
  });

  it("returns webhook validation config", () => {
    expect(
      getTwilioWebhookConfigFromEnv({
        TWILIO_AUTH_TOKEN: "auth-token",
        TWILIO_WEBHOOK_BASE_URL: "https://example.com",
      }),
    ).toEqual({
      authToken: "auth-token",
      publicBaseUrl: "https://example.com",
    });
  });
});

describe("validateTwilioFormRequest", () => {
  it("validates signed form callbacks", () => {
    const formData = new URLSearchParams({
      CallSid: "CA123",
      CallStatus: "completed",
      From: "+441234567890",
      To: "+441112223334",
    });
    const signature = sign("https://example.com/api/twilio/status-callback", formData);

    expect(
      validateTwilioFormRequest({
        authToken: "auth-token",
        requestUrl: "http://localhost:3000/api/twilio/status-callback",
        publicBaseUrl: "https://example.com",
        signature,
        formData,
      }),
    ).toBe(true);
  });

  it("rejects missing or invalid signatures", () => {
    const formData = new URLSearchParams({
      CallSid: "CA123",
      CallStatus: "completed",
    });

    expect(
      validateTwilioFormRequest({
        authToken: "auth-token",
        requestUrl: "https://example.com/api/twilio/status-callback",
        signature: null,
        formData,
      }),
    ).toBe(false);
    expect(
      validateTwilioFormRequest({
        authToken: "auth-token",
        requestUrl: "https://example.com/api/twilio/status-callback",
        signature: "wrong",
        formData,
      }),
    ).toBe(false);
  });
});

function sign(url: string, formData: URLSearchParams): string {
  const payload = [...formData.entries()]
    .sort(([leftName], [rightName]) => leftName.localeCompare(rightName))
    .reduce((value, [name, parameterValue]) => `${value}${name}${parameterValue}`, url);

  return createHmac("sha1", "auth-token").update(payload).digest("base64");
}
