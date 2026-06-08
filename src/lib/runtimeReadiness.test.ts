import { describe, expect, it } from "vitest";

import { getRuntimeReadiness } from "./runtimeReadiness";

describe("getRuntimeReadiness", () => {
  it("returns ok when required production config is present", () => {
    expect(
      getRuntimeReadiness({
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
      }),
    ).toMatchObject({
      status: "ok",
      checks: {
        database: {
          configured: true,
          required: true,
        },
        adminAuth: {
          configured: true,
          required: true,
        },
        twilio: {
          configured: false,
          required: false,
        },
        elevenLabs: {
          configured: false,
          required: false,
        },
      },
    });
  });

  it("returns degraded when required production config is missing", () => {
    expect(getRuntimeReadiness({})).toMatchObject({
      status: "degraded",
      checks: {
        database: {
          configured: false,
        },
        adminAuth: {
          configured: false,
        },
      },
    });
  });
});
