import { afterEach, describe, expect, it, vi } from "vitest";

import { bookingDecisions } from "@/lib/bookingRules";
import { resetRateLimitBucketsForTests } from "@/server/rateLimit";

import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  resetRateLimitBucketsForTests();
});

describe("POST /api/bookings/evaluate", () => {
  it("evaluates a valid booking request", async () => {
    const response = await POST(
      new Request("http://localhost/api/bookings/evaluate", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "2026-06-08T18:00:00+01:00",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
      }),
    );

    await expect(response.json()).resolves.toMatchObject({
      business: {
        id: "purple-olive-liverpool",
      },
      booking: {
        decision: bookingDecisions.autoConfirm,
        reasons: [],
      },
    });
  });

  it("returns bad request for invalid payloads", async () => {
    const response = await POST(
      new Request("http://localhost/api/bookings/evaluate", {
        method: "POST",
        body: JSON.stringify({
          customerName: "",
        }),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });

  it("rate limits excessive evaluation requests", async () => {
    vi.stubEnv("RATE_LIMIT_PUBLIC_BOOKINGS_LIMIT", "1");

    const firstResponse = await POST(evaluationRequest());
    const secondResponse = await POST(evaluationRequest());

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(429);
  });
});

function evaluationRequest(): Request {
  return new Request("http://localhost/api/bookings/evaluate", {
    body: JSON.stringify({
      customerName: "Adeel",
      startsAt: "2026-06-08T18:00:00+01:00",
      partySize: 2,
      phoneNumber: "+447700900000",
    }),
    headers: {
      "x-forwarded-for": "203.0.113.20",
    },
    method: "POST",
  });
}
