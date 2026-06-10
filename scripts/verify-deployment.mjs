const deploymentUrl = process.env.DEPLOYMENT_URL;
const voiceApiSecret = process.env.VOICE_API_SECRET;
const monitoringApiSecret = process.env.MONITORING_API_SECRET;
const smokeTestDate = process.env.SMOKE_TEST_DATE ?? "2026-06-09";

if (!deploymentUrl) {
  console.error("Missing DEPLOYMENT_URL. Example: DEPLOYMENT_URL=https://example.vercel.app");
  process.exit(1);
}

const baseUrl = deploymentUrl.replace(/\/$/, "");
const checks = [
  {
    name: "homepage loads",
    request: () => fetch(`${baseUrl}/`),
    validate: async (response) => {
      const body = await response.text();
      return response.status === 200 && body.includes("AI receptionist booking dashboard");
    },
  },
  {
    name: "health",
    request: () => fetch(`${baseUrl}/api/health`),
    validate: async (response) => {
      const payload = await response.json();
      return response.status === 200 && payload.status === "ok";
    },
  },
  {
    name: "admin page redirects to login",
    request: () =>
      fetch(`${baseUrl}/admin/bookings`, {
        redirect: "manual",
      }),
    validate: (response) =>
      [307, 308].includes(response.status) &&
      (response.headers.get("location") ?? "").includes("/admin/login"),
  },
  {
    name: "admin API requires auth",
    request: () => fetch(`${baseUrl}/api/admin/bookings?date=${smokeTestDate}`),
    validate: (response) => response.status === 401,
  },
  {
    name: "admin CSV export requires auth",
    request: () => fetch(`${baseUrl}/api/admin/bookings/export?date=${smokeTestDate}`),
    validate: (response) => response.status === 401,
  },
  {
    name: "voice tools require auth",
    request: () => fetch(`${baseUrl}/api/voice/context`),
    validate: (response) => response.status === 401,
  },
  {
    name: "public booking validation is reachable",
    request: () =>
      fetch(`${baseUrl}/api/bookings/evaluate`, {
        body: JSON.stringify({
          customerName: "Smoke Test",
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
    name: "twilio callback is guarded",
    request: () =>
      fetch(`${baseUrl}/api/twilio/status-callback`, {
        body: new URLSearchParams({
          CallSid: "SMOKE_TEST_CALL",
          CallStatus: "completed",
        }),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "X-Twilio-Signature": "invalid-smoke-signature",
        },
        method: "POST",
      }),
    validate: (response) => response.status === 401 || response.status === 503,
  },
  {
    name: "voice context accepts bearer auth",
    skip: !voiceApiSecret,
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
    name: "monitoring summary is guarded",
    request: () => fetch(`${baseUrl}/api/monitoring/summary`),
    validate: (response) => response.status === 401 || response.status === 503,
  },
  {
    name: "monitoring summary accepts bearer auth",
    skip: !monitoringApiSecret,
    request: () =>
      fetch(`${baseUrl}/api/monitoring/summary`, {
        headers: {
          Authorization: `Bearer ${monitoringApiSecret}`,
        },
      }),
    validate: async (response) => {
      const payload = await response.json();

      return (
        response.status === 200 &&
        payload.service === "purple-olive-ai-receptionist" &&
        Boolean(payload.metrics) &&
        Array.isArray(payload.alerts)
      );
    },
  },
];

let failedChecks = 0;

for (const check of checks) {
  if (check.skip) {
    console.log(`SKIP ${check.name}`);
    continue;
  }

  try {
    const response = await check.request();
    const passed = await check.validate(response);

    if (passed) {
      console.log(`PASS ${check.name}`);
    } else {
      failedChecks += 1;
      console.error(
        `FAIL ${check.name}: received HTTP ${response.status}${formatResponseHint(response)}`,
      );
    }
  } catch (error) {
    failedChecks += 1;
    console.error(`FAIL ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failedChecks > 0) {
  process.exit(1);
}

function formatResponseHint(response) {
  const location = response.headers.get("location");

  if (location) {
    return ` location=${location}`;
  }

  return "";
}
