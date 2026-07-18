import { getAdminAuthConfigFromEnv } from "@/lib/adminAuth";

type RuntimeReadinessEnv = Record<string, string | undefined>;

export type RuntimeReadinessCheck = {
  configured: boolean;
  required: boolean;
};

export type RuntimeReadiness = {
  status: "ok" | "degraded";
  checks: {
    database: RuntimeReadinessCheck;
    adminAuth: RuntimeReadinessCheck;
    twilio: RuntimeReadinessCheck;
    twilioWebhooks: RuntimeReadinessCheck;
    bookingVerification: RuntimeReadinessCheck;
    voiceTools: RuntimeReadinessCheck;
    monitoring: RuntimeReadinessCheck;
    elevenLabs: RuntimeReadinessCheck;
  };
};

export function getRuntimeReadiness(env: RuntimeReadinessEnv = process.env): RuntimeReadiness {
  const checks = {
    database: {
      configured: Boolean(env.DATABASE_URL),
      required: true,
    },
    adminAuth: {
      configured: Boolean(getAdminAuthConfigFromEnv(env)),
      required: true,
    },
    twilio: {
      configured: Boolean(
        env.TWILIO_SMS_ENABLED === "true" &&
        env.TWILIO_ACCOUNT_SID &&
        env.TWILIO_AUTH_TOKEN &&
        env.TWILIO_FROM_NUMBER,
      ),
      required: false,
    },
    twilioWebhooks: {
      configured: Boolean(env.TWILIO_AUTH_TOKEN),
      required: false,
    },
    bookingVerification: {
      configured: Boolean(
        env.BOOKING_VERIFICATION_SECRET &&
        env.TWILIO_SMS_ENABLED === "true" &&
        env.TWILIO_ACCOUNT_SID &&
        env.TWILIO_AUTH_TOKEN &&
        env.TWILIO_FROM_NUMBER,
      ),
      required: false,
    },
    voiceTools: {
      configured: Boolean(env.VOICE_API_SECRET),
      required: false,
    },
    monitoring: {
      configured: Boolean(env.MONITORING_API_SECRET),
      required: false,
    },
    elevenLabs: {
      configured: Boolean(
        env.ELEVENLABS_AGENT_ID && (env.TWILIO_VOICE_NUMBER || env.TWILIO_FROM_NUMBER),
      ),
      required: false,
    },
  };

  const hasMissingRequiredCheck = Object.values(checks).some(
    (check) => check.required && !check.configured,
  );

  return {
    status: hasMissingRequiredCheck ? "degraded" : "ok",
    checks,
  };
}
