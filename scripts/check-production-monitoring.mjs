const deploymentUrl = process.env.DEPLOYMENT_URL;
const monitoringApiSecret = process.env.MONITORING_API_SECRET;
const baseUrl = deploymentUrl?.replace(/\/$/, "");

if (!baseUrl) {
  console.error("Missing DEPLOYMENT_URL.");
  process.exit(1);
}

if (!monitoringApiSecret) {
  console.error("Missing MONITORING_API_SECRET.");
  process.exit(1);
}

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
    name: "monitoring summary",
    request: () =>
      fetch(`${baseUrl}/api/monitoring/summary`, {
        headers: {
          Authorization: `Bearer ${monitoringApiSecret}`,
        },
      }),
    validate: async (response) => {
      const payload = await response.json();

      if (response.status !== 200 || payload.service !== "purple-olive-ai-receptionist") {
        return false;
      }

      const criticalAlerts = Array.isArray(payload.alerts)
        ? payload.alerts.filter((alert) => alert.severity === "critical")
        : [];

      if (criticalAlerts.length > 0) {
        console.error(`Critical monitoring alerts: ${JSON.stringify(criticalAlerts)}`);
        return false;
      }

      return Boolean(payload.metrics);
    },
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
    }
  } catch (error) {
    failedChecks += 1;
    console.error(`FAIL ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failedChecks > 0) {
  process.exit(1);
}
