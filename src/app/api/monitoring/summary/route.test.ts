import { afterEach, describe, expect, it, vi } from "vitest";

import { getMonitoringSummary } from "@/server/monitoring/getMonitoringSummary";

import { GET } from "./route";

vi.mock("@/server/monitoring/getMonitoringSummary", () => ({
  getMonitoringSummary: vi.fn(),
}));

const mockedGetMonitoringSummary = vi.mocked(getMonitoringSummary);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("GET /api/monitoring/summary", () => {
  it("returns unavailable when monitoring auth is not configured", async () => {
    const response = await GET(new Request("http://localhost/api/monitoring/summary"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "monitoring_auth_not_configured",
    });
  });

  it("requires the monitoring bearer token", async () => {
    vi.stubEnv("MONITORING_API_SECRET", "secret");

    const response = await GET(new Request("http://localhost/api/monitoring/summary"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "monitoring_auth_required",
    });
  });

  it("returns the monitoring summary for authorized requests", async () => {
    vi.stubEnv("MONITORING_API_SECRET", "secret");
    mockedGetMonitoringSummary.mockResolvedValueOnce({
      service: "purple-olive-ai-receptionist",
      generatedAt: "2026-06-11T10:30:00.000Z",
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      window: {
        businessDate: "2026-06-11",
        last24HoursSince: "2026-06-10T10:30:00.000Z",
      },
      runtime: {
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
            configured: true,
            required: false,
          },
          elevenLabs: {
            configured: false,
            required: false,
          },
        },
      },
      metrics: {
        bookings: {
          pendingApproval: 0,
          confirmedToday: 0,
          needsFollowUp: 0,
        },
        sms: {
          queued: 0,
          failedLast24Hours: 0,
          oldestQueuedCreatedAt: null,
          oldestQueuedAgeMinutes: null,
        },
        calls: {
          callbacksLast24Hours: 0,
          failedCallbacksLast24Hours: 0,
        },
      },
      alerts: [],
    });

    const response = await GET(
      new Request("http://localhost/api/monitoring/summary", {
        headers: {
          authorization: "Bearer secret",
        },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      service: "purple-olive-ai-receptionist",
      alerts: [],
    });
  });
});
