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
        twilioWebhooks: {
          configured: false,
          required: false,
        },
        bookingVerification: {
          configured: false,
          required: false,
        },
        voiceTools: {
          configured: false,
          required: false,
        },
        monitoring: {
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

  it("only marks booking verification configured with its secret and enabled Twilio SMS", () => {
    const baseEnvironment = {
      DATABASE_URL: "postgresql://example",
      ADMIN_USERNAME: "admin",
      ADMIN_PASSWORD: "password",
      ADMIN_AUTH_SECRET: "secret",
      TWILIO_ACCOUNT_SID: "AC123",
      TWILIO_AUTH_TOKEN: "auth-token",
      TWILIO_FROM_NUMBER: "+15550000000",
      TWILIO_SMS_ENABLED: "true",
    };

    expect(getRuntimeReadiness(baseEnvironment)).toMatchObject({
      checks: {
        bookingVerification: {
          configured: false,
          required: false,
        },
      },
    });
    expect(
      getRuntimeReadiness({
        ...baseEnvironment,
        BOOKING_VERIFICATION_SECRET: "verification-secret",
      }),
    ).toMatchObject({
      checks: {
        bookingVerification: {
          configured: true,
          required: false,
        },
      },
    });
  });

  it("only marks Twilio configured when SMS sending is enabled", () => {
    expect(
      getRuntimeReadiness({
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
        TWILIO_ACCOUNT_SID: "AC123",
        TWILIO_AUTH_TOKEN: "auth-token",
        TWILIO_FROM_NUMBER: "+15550000000",
      }),
    ).toMatchObject({
      checks: {
        twilio: {
          configured: false,
        },
        twilioWebhooks: {
          configured: true,
        },
      },
    });
    expect(
      getRuntimeReadiness({
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
        TWILIO_ACCOUNT_SID: "AC123",
        TWILIO_AUTH_TOKEN: "auth-token",
        TWILIO_FROM_NUMBER: "+15550000000",
        TWILIO_SMS_ENABLED: "true",
      }),
    ).toMatchObject({
      checks: {
        twilio: {
          configured: true,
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

  it("marks voice tools configured when the voice API secret is present", () => {
    expect(
      getRuntimeReadiness({
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
        VOICE_API_SECRET: "voice-secret",
      }),
    ).toMatchObject({
      checks: {
        voiceTools: {
          configured: true,
          required: false,
        },
      },
    });
  });

  it("marks monitoring configured when the monitoring API secret is present", () => {
    expect(
      getRuntimeReadiness({
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
        MONITORING_API_SECRET: "monitoring-secret",
      }),
    ).toMatchObject({
      checks: {
        monitoring: {
          configured: true,
          required: false,
        },
      },
    });
  });

  it("only marks ElevenLabs configured when agent ID and voice number are present", () => {
    const baseEnvironment = {
      DATABASE_URL: "postgresql://example",
      ADMIN_USERNAME: "admin",
      ADMIN_PASSWORD: "password",
      ADMIN_AUTH_SECRET: "secret",
      ELEVENLABS_AGENT_ID: "agent_123",
    };

    expect(getRuntimeReadiness(baseEnvironment)).toMatchObject({
      checks: {
        elevenLabs: {
          configured: false,
          required: false,
        },
      },
    });
    expect(
      getRuntimeReadiness({
        ...baseEnvironment,
        TWILIO_VOICE_NUMBER: "+447700900000",
      }),
    ).toMatchObject({
      checks: {
        elevenLabs: {
          configured: true,
          required: false,
        },
      },
    });
  });
});
