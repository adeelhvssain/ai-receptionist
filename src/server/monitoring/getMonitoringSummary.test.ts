import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { MonitoringRepository } from "@/server/monitoring/monitoringRepository";

import { getMonitoringSummary } from "./getMonitoringSummary";

function createFakeRepository(): {
  repository: MonitoringRepository;
  inputs: Array<{ businessId: string; businessDate: string; last24HoursSince: Date }>;
} {
  const inputs: Array<{ businessId: string; businessDate: string; last24HoursSince: Date }> = [];

  return {
    inputs,
    repository: {
      async getSnapshot(input) {
        inputs.push(input);

        return {
          pendingApprovalBookings: 6,
          confirmedBookingsToday: 12,
          needsFollowUpBookings: 1,
          queuedSmsMessages: 3,
          failedSmsMessagesLast24Hours: 2,
          oldestQueuedSmsCreatedAt: new Date("2026-06-11T10:00:00.000Z"),
          callCallbacksLast24Hours: 10,
          failedCallCallbacksLast24Hours: 1,
        };
      },
    },
  };
}

describe("getMonitoringSummary", () => {
  it("returns an operational summary and alert signals", async () => {
    const { repository, inputs } = createFakeRepository();

    const response = await getMonitoringSummary({
      now: new Date("2026-06-11T10:30:00.000Z"),
      env: {
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
      },
      repository,
      businessProfile: purpleOliveBusinessProfile,
    });

    expect(inputs).toEqual([
      {
        businessId: "purple-olive-liverpool",
        businessDate: "2026-06-11",
        last24HoursSince: new Date("2026-06-10T10:30:00.000Z"),
      },
    ]);
    expect(response).toMatchObject({
      service: "purple-olive-ai-receptionist",
      generatedAt: "2026-06-11T10:30:00.000Z",
      runtime: {
        status: "ok",
      },
      metrics: {
        bookings: {
          pendingApproval: 6,
          confirmedToday: 12,
          needsFollowUp: 1,
        },
        sms: {
          queued: 3,
          failedLast24Hours: 2,
          oldestQueuedCreatedAt: "2026-06-11T10:00:00.000Z",
          oldestQueuedAgeMinutes: 30,
        },
        calls: {
          callbacksLast24Hours: 10,
          failedCallbacksLast24Hours: 1,
        },
      },
    });
    expect(response.alerts.map((alert) => alert.code)).toEqual([
      "pending_approvals_high",
      "sms_queue_stale",
      "sms_failures_detected",
      "call_failures_detected",
    ]);
  });

  it("reports degraded runtime config as a critical alert", async () => {
    const { repository } = createFakeRepository();

    const response = await getMonitoringSummary({
      now: new Date("2026-06-11T10:30:00.000Z"),
      env: {},
      repository,
      businessProfile: purpleOliveBusinessProfile,
    });

    expect(response.runtime.status).toBe("degraded");
    expect(response.alerts[0]).toMatchObject({
      code: "runtime_degraded",
      severity: "critical",
    });
  });

  it("returns no alerts when operational metrics are below thresholds", async () => {
    const response = await getMonitoringSummary({
      now: new Date("2026-06-11T10:30:00.000Z"),
      env: {
        DATABASE_URL: "postgresql://example",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
        ADMIN_AUTH_SECRET: "secret",
        MONITORING_PENDING_APPROVAL_ALERT_THRESHOLD: "not-a-number",
        MONITORING_QUEUED_SMS_MAX_AGE_MINUTES: "0",
        MONITORING_FAILED_SMS_ALERT_THRESHOLD: "2",
        MONITORING_FAILED_CALL_ALERT_THRESHOLD: "2",
      },
      repository: {
        async getSnapshot() {
          return {
            pendingApprovalBookings: 1,
            confirmedBookingsToday: 2,
            needsFollowUpBookings: 0,
            queuedSmsMessages: 0,
            failedSmsMessagesLast24Hours: 1,
            oldestQueuedSmsCreatedAt: null,
            callCallbacksLast24Hours: 3,
            failedCallCallbacksLast24Hours: 1,
          };
        },
      },
      businessProfile: purpleOliveBusinessProfile,
    });

    expect(response.metrics.sms.oldestQueuedCreatedAt).toBeNull();
    expect(response.metrics.sms.oldestQueuedAgeMinutes).toBeNull();
    expect(response.alerts).toEqual([]);
  });
});
