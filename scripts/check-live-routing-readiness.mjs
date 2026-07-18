const deploymentUrl = process.env.DEPLOYMENT_URL;
const voiceApiSecret = process.env.VOICE_API_SECRET;
const monitoringApiSecret = process.env.MONITORING_API_SECRET;
const smokeTestDate = process.env.SMOKE_TEST_DATE ?? "2026-06-11";
const baseUrl = deploymentUrl?.replace(/\/$/, "");

const requiredEnvironment = [
  ["DEPLOYMENT_URL", deploymentUrl],
  ["VOICE_API_SECRET", voiceApiSecret],
  ["MONITORING_API_SECRET", monitoringApiSecret],
];

const missingEnvironment = requiredEnvironment.filter(([, value]) => !value).map(([name]) => name);

if (missingEnvironment.length > 0) {
  console.error(`Missing required environment: ${missingEnvironment.join(", ")}`);
  process.exit(1);
}

const checks = [
  {
    name: "production health is ok",
    remediation: "Check Vercel environment variables and database connectivity.",
    request: () => fetch(`${baseUrl}/api/health`),
    validate: async (response) => {
      const payload = await response.json();

      return (
        response.status === 200 &&
        payload.status === "ok" &&
        payload.checks?.bookingVerification?.configured === true
      );
    },
  },
  {
    name: "monitoring has no critical alerts",
    remediation: "Open /api/monitoring/summary and resolve any critical runtime alerts.",
    request: () =>
      fetch(`${baseUrl}/api/monitoring/summary`, {
        headers: {
          Authorization: `Bearer ${monitoringApiSecret}`,
        },
      }),
    validate: async (response) => {
      const payload = await response.json();

      if (
        response.status !== 200 ||
        payload.service !== "purple-olive-ai-receptionist" ||
        !Array.isArray(payload.alerts)
      ) {
        return false;
      }

      const criticalAlerts = payload.alerts.filter((alert) => alert.severity === "critical");

      if (criticalAlerts.length > 0) {
        console.error(`Critical alerts: ${JSON.stringify(criticalAlerts)}`);
        return false;
      }

      return true;
    },
  },
  {
    name: "voice tools reject missing auth",
    remediation: "Confirm /api/voice/* routes are protected before exposing them to ElevenLabs.",
    request: () => fetch(`${baseUrl}/api/voice/context`),
    validate: (response) => response.status === 401,
  },
  {
    name: "voice context accepts configured auth",
    remediation: "Set the same VOICE_API_SECRET in Vercel and ElevenLabs secret variables.",
    request: () =>
      fetch(`${baseUrl}/api/voice/context`, {
        headers: {
          Authorization: `Bearer ${voiceApiSecret}`,
        },
      }),
    validate: async (response) => {
      const payload = await response.json();

      return response.status === 200 && Boolean(payload.business?.name);
    },
  },
  {
    name: "booking validation is reachable",
    remediation: "Check public booking endpoints before connecting a live caller.",
    request: () =>
      fetch(`${baseUrl}/api/bookings/evaluate`, {
        body: JSON.stringify({
          customerName: "Live Routing Readiness",
          startsAt: `${smokeTestDate}T18:00:00+01:00`,
          partySize: 2,
          phoneNumber: "+440000000000",
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      }),
    validate: async (response) => {
      const payload = await response.json();

      return response.status === 200 && Boolean(payload.booking?.decision);
    },
  },
  {
    name: "twilio callback validation is configured",
    remediation:
      "Set TWILIO_AUTH_TOKEN and TWILIO_WEBHOOK_BASE_URL in Vercel, redeploy, then retry.",
    request: () =>
      fetch(`${baseUrl}/api/twilio/status-callback`, {
        body: new URLSearchParams({
          CallSid: "LIVE_READINESS_CHECK",
          CallStatus: "completed",
        }),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "X-Twilio-Signature": "invalid-live-readiness-signature",
        },
        method: "POST",
      }),
    validate: (response) => response.status === 401,
  },
  {
    name: "admin dashboard stays protected",
    remediation: "Confirm middleware/auth is active before live customer data enters the system.",
    request: () =>
      fetch(`${baseUrl}/admin/bookings`, {
        redirect: "manual",
      }),
    validate: (response) =>
      [307, 308].includes(response.status) &&
      (response.headers.get("location") ?? "").includes("/admin/login"),
  },
];

let failedChecks = 0;

for (const check of checks) {
  try {
    const response = await check.request();
    const passed = await check.validate(response);

    if (passed) {
      console.log(`PASS ${check.name}`);
    } else {
      failedChecks += 1;
      console.error(`FAIL ${check.name}: received HTTP ${response.status}`);
      console.error(`Remediation: ${check.remediation}`);
    }
  } catch (error) {
    failedChecks += 1;
    console.error(`FAIL ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
    console.error(`Remediation: ${check.remediation}`);
  }
}

if (failedChecks > 0) {
  process.exit(1);
}
