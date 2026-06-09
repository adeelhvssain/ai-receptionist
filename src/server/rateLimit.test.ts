import { afterEach, describe, expect, it } from "vitest";

import {
  consumeRateLimit,
  getRateLimitConfigFromEnv,
  rateLimitRequest,
  resetRateLimitBucketsForTests,
} from "./rateLimit";

afterEach(() => {
  resetRateLimitBucketsForTests();
});

describe("getRateLimitConfigFromEnv", () => {
  it("uses sensible defaults", () => {
    expect(getRateLimitConfigFromEnv({})).toEqual({
      enabled: true,
      policies: {
        publicBookings: {
          limit: 20,
          windowSeconds: 60,
        },
        voiceTools: {
          limit: 120,
          windowSeconds: 60,
        },
        twilioCallbacks: {
          limit: 180,
          windowSeconds: 60,
        },
      },
    });
  });

  it("allows production overrides", () => {
    expect(
      getRateLimitConfigFromEnv({
        RATE_LIMIT_ENABLED: "false",
        RATE_LIMIT_PUBLIC_BOOKINGS_LIMIT: "5",
        RATE_LIMIT_PUBLIC_BOOKINGS_WINDOW_SECONDS: "30",
        RATE_LIMIT_VOICE_TOOLS_LIMIT: "50",
        RATE_LIMIT_VOICE_TOOLS_WINDOW_SECONDS: "10",
        RATE_LIMIT_TWILIO_CALLBACKS_LIMIT: "500",
        RATE_LIMIT_TWILIO_CALLBACKS_WINDOW_SECONDS: "120",
      }),
    ).toEqual({
      enabled: false,
      policies: {
        publicBookings: {
          limit: 5,
          windowSeconds: 30,
        },
        voiceTools: {
          limit: 50,
          windowSeconds: 10,
        },
        twilioCallbacks: {
          limit: 500,
          windowSeconds: 120,
        },
      },
    });
  });
});

describe("consumeRateLimit", () => {
  it("blocks requests over the limit within the window", () => {
    const firstResult = consumeRateLimit({
      identifier: "publicBookings:203.0.113.10",
      policy: {
        limit: 2,
        windowSeconds: 60,
      },
      now: new Date("2026-06-09T12:00:00.000Z"),
    });
    const secondResult = consumeRateLimit({
      identifier: "publicBookings:203.0.113.10",
      policy: {
        limit: 2,
        windowSeconds: 60,
      },
      now: new Date("2026-06-09T12:00:01.000Z"),
    });
    const thirdResult = consumeRateLimit({
      identifier: "publicBookings:203.0.113.10",
      policy: {
        limit: 2,
        windowSeconds: 60,
      },
      now: new Date("2026-06-09T12:00:02.000Z"),
    });

    expect(firstResult).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    expect(secondResult).toMatchObject({
      allowed: true,
      remaining: 0,
    });
    expect(thirdResult).toMatchObject({
      allowed: false,
      remaining: 0,
    });
  });

  it("resets the bucket after the window", () => {
    const policy = {
      limit: 1,
      windowSeconds: 60,
    };

    consumeRateLimit({
      identifier: "voiceTools:203.0.113.10",
      policy,
      now: new Date("2026-06-09T12:00:00.000Z"),
    });
    const result = consumeRateLimit({
      identifier: "voiceTools:203.0.113.10",
      policy,
      now: new Date("2026-06-09T12:01:00.000Z"),
    });

    expect(result).toMatchObject({
      allowed: true,
      remaining: 0,
    });
  });
});

describe("rateLimitRequest", () => {
  it("uses the first forwarded IP as the client key", async () => {
    const config = {
      enabled: true,
      policies: {
        publicBookings: {
          limit: 1,
          windowSeconds: 60,
        },
        voiceTools: {
          limit: 1,
          windowSeconds: 60,
        },
        twilioCallbacks: {
          limit: 1,
          windowSeconds: 60,
        },
      },
    };
    const request = new Request("http://localhost/api/bookings", {
      headers: {
        "x-forwarded-for": "203.0.113.10, 198.51.100.20",
      },
    });

    expect(rateLimitRequest(request, "publicBookings", config)).toBeNull();
    const response = rateLimitRequest(request, "publicBookings", config);

    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBe("60");
    await expect(response?.json()).resolves.toMatchObject({
      error: "rate_limited",
    });
  });

  it("does nothing when disabled", () => {
    expect(
      rateLimitRequest(new Request("http://localhost/api/bookings"), "publicBookings", {
        enabled: false,
        policies: getRateLimitConfigFromEnv({}).policies,
      }),
    ).toBeNull();
  });
});
