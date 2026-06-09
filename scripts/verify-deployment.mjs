const deploymentUrl = process.env.DEPLOYMENT_URL;
const voiceApiSecret = process.env.VOICE_API_SECRET;

if (!deploymentUrl) {
  console.error("Missing DEPLOYMENT_URL. Example: DEPLOYMENT_URL=https://example.vercel.app");
  process.exit(1);
}

const baseUrl = deploymentUrl.replace(/\/$/, "");
const checks = [
  {
    name: "health",
    request: () => fetch(`${baseUrl}/api/health`),
    validate: async (response) => {
      const payload = await response.json();
      return response.status === 200 && payload.status === "ok";
    },
  },
  {
    name: "admin API requires auth",
    request: () => fetch(`${baseUrl}/api/admin/bookings?date=2026-06-09`),
    validate: (response) => response.status === 401,
  },
  {
    name: "voice tools require auth",
    request: () => fetch(`${baseUrl}/api/voice/context`),
    validate: (response) => response.status === 401,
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
      console.error(`FAIL ${check.name}: received HTTP ${response.status}`);
    }
  } catch (error) {
    failedChecks += 1;
    console.error(`FAIL ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failedChecks > 0) {
  process.exit(1);
}
