import { createHmac } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { resetRateLimitBucketsForTests } from "@/server/rateLimit";
import { recordCallStatusCallback } from "@/server/twilio/recordCallStatusCallback";

import { POST } from "./route";

vi.mock("@/server/twilio/recordCallStatusCallback", () => ({
  recordCallStatusCallback: vi.fn(),
}));

const mockedRecordCallStatusCallback = vi.mocked(recordCallStatusCallback);

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  resetRateLimitBucketsForTests();
});

describe("POST /api/twilio/status-callback", () => {
  it("returns unavailable when webhook validation is not configured", async () => {
    const response = await POST(
      new Request("https://example.com/api/twilio/status-callback", {
        method: "POST",
      }),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: "twilio_webhook_not_configured",
    });
  });

  it("rejects invalid Twilio signatures", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "auth-token");

    const response = await POST(
      new Request("https://example.com/api/twilio/status-callback", {
        body: formBody(),
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "x-twilio-signature": "wrong",
        },
        method: "POST",
      }),
    );

    expect(response.status).toBe(401);
    expect(mockedRecordCallStatusCallback).not.toHaveBeenCalled();
  });

  it("records valid Twilio status callbacks", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "auth-token");
    mockedRecordCallStatusCallback.mockResolvedValueOnce({
      ok: true,
      callLog: {
        id: "call_log_123",
        twilioCallSid: "CA123",
        callStatus: "completed",
      },
    });
    const body = formBody();

    const response = await POST(
      new Request("https://example.com/api/twilio/status-callback", {
        body,
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "x-twilio-signature": sign("https://example.com/api/twilio/status-callback", body),
        },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(mockedRecordCallStatusCallback).toHaveBeenCalledWith(new URLSearchParams(body));
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      callLog: {
        twilioCallSid: "CA123",
      },
    });
  });

  it("uses the configured public base URL for signature validation", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "auth-token");
    vi.stubEnv("TWILIO_WEBHOOK_BASE_URL", "https://restaurant.example");
    mockedRecordCallStatusCallback.mockResolvedValueOnce({
      ok: true,
      callLog: {
        id: "call_log_123",
        twilioCallSid: "CA123",
        callStatus: "ringing",
      },
    });
    const body = formBody({ CallStatus: "ringing" });

    const response = await POST(
      new Request("http://localhost:3000/api/twilio/status-callback", {
        body,
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "x-twilio-signature": sign("https://restaurant.example/api/twilio/status-callback", body),
        },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
  });

  it("rate limits excessive callbacks before signature validation", async () => {
    vi.stubEnv("RATE_LIMIT_TWILIO_CALLBACKS_LIMIT", "1");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "auth-token");

    const firstResponse = await POST(twilioRequest());
    const secondResponse = await POST(twilioRequest());

    expect(firstResponse.status).toBe(401);
    expect(secondResponse.status).toBe(429);
    expect(mockedRecordCallStatusCallback).not.toHaveBeenCalled();
  });
});

function twilioRequest(): Request {
  return new Request("https://example.com/api/twilio/status-callback", {
    body: formBody(),
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-forwarded-for": "203.0.113.30",
      "x-twilio-signature": "wrong",
    },
    method: "POST",
  });
}

function formBody(overrides: Record<string, string> = {}): string {
  return new URLSearchParams({
    CallSid: "CA123",
    CallStatus: "completed",
    From: "+447700900000",
    To: "+441234567890",
    ...overrides,
  }).toString();
}

function sign(url: string, body: string): string {
  const formData = new URLSearchParams(body);
  const payload = [...formData.entries()]
    .sort(([leftName], [rightName]) => leftName.localeCompare(rightName))
    .reduce((value, [name, parameterValue]) => `${value}${name}${parameterValue}`, url);

  return createHmac("sha1", "auth-token").update(payload).digest("base64");
}
