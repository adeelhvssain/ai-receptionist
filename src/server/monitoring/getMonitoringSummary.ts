import { getRuntimeReadiness, type RuntimeReadiness } from "@/lib/runtimeReadiness";
import { formatDateInTimeZone } from "@/lib/dateTime";
import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaMonitoringRepository,
  type MonitoringRepository,
} from "@/server/monitoring/monitoringRepository";

const defaultPendingApprovalAlertThreshold = 5;
const defaultQueuedSmsMaxAgeMinutes = 15;
const defaultFailedSmsAlertThreshold = 1;
const defaultFailedCallAlertThreshold = 1;

type MonitoringEnv = Record<string, string | undefined>;

export type MonitoringAlert = {
  code:
    | "runtime_degraded"
    | "pending_approvals_high"
    | "sms_queue_stale"
    | "sms_failures_detected"
    | "call_failures_detected";
  severity: "warning" | "critical";
  message: string;
};

export type MonitoringSummary = {
  service: "purple-olive-ai-receptionist";
  generatedAt: string;
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  window: {
    businessDate: string;
    last24HoursSince: string;
  };
  runtime: RuntimeReadiness;
  metrics: {
    bookings: {
      pendingApproval: number;
      confirmedToday: number;
      needsFollowUp: number;
    };
    sms: {
      queued: number;
      failedLast24Hours: number;
      oldestQueuedCreatedAt: string | null;
      oldestQueuedAgeMinutes: number | null;
    };
    calls: {
      callbacksLast24Hours: number;
      failedCallbacksLast24Hours: number;
    };
  };
  alerts: MonitoringAlert[];
};

export async function getMonitoringSummary(
  input: {
    now?: Date;
    env?: MonitoringEnv;
    repository?: MonitoringRepository;
    businessProfile?: BusinessProfile;
  } = {},
): Promise<MonitoringSummary> {
  const now = input.now ?? new Date();
  const env = input.env ?? process.env;
  const businessProfile = input.businessProfile ?? getBusinessProfileFromEnv(env);
  const repository = input.repository ?? prismaMonitoringRepository;
  const businessDate = formatDateInTimeZone(now, businessProfile.bookingPolicy.timeZone);
  const last24HoursSince = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const snapshot = await repository.getSnapshot({
    businessId: businessProfile.id,
    businessDate,
    last24HoursSince,
  });
  const oldestQueuedAgeMinutes = snapshot.oldestQueuedSmsCreatedAt
    ? Math.floor((now.getTime() - snapshot.oldestQueuedSmsCreatedAt.getTime()) / 60_000)
    : null;
  const runtime = getRuntimeReadiness(env);
  const metrics = {
    bookings: {
      pendingApproval: snapshot.pendingApprovalBookings,
      confirmedToday: snapshot.confirmedBookingsToday,
      needsFollowUp: snapshot.needsFollowUpBookings,
    },
    sms: {
      queued: snapshot.queuedSmsMessages,
      failedLast24Hours: snapshot.failedSmsMessagesLast24Hours,
      oldestQueuedCreatedAt: snapshot.oldestQueuedSmsCreatedAt?.toISOString() ?? null,
      oldestQueuedAgeMinutes,
    },
    calls: {
      callbacksLast24Hours: snapshot.callCallbacksLast24Hours,
      failedCallbacksLast24Hours: snapshot.failedCallCallbacksLast24Hours,
    },
  };

  return {
    service: "purple-olive-ai-receptionist",
    generatedAt: now.toISOString(),
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    window: {
      businessDate,
      last24HoursSince: last24HoursSince.toISOString(),
    },
    runtime,
    metrics,
    alerts: buildAlerts({
      env,
      runtime,
      pendingApprovalBookings: snapshot.pendingApprovalBookings,
      failedSmsMessagesLast24Hours: snapshot.failedSmsMessagesLast24Hours,
      oldestQueuedAgeMinutes,
      failedCallCallbacksLast24Hours: snapshot.failedCallCallbacksLast24Hours,
    }),
  };
}

function buildAlerts(input: {
  env: MonitoringEnv;
  runtime: RuntimeReadiness;
  pendingApprovalBookings: number;
  failedSmsMessagesLast24Hours: number;
  oldestQueuedAgeMinutes: number | null;
  failedCallCallbacksLast24Hours: number;
}): MonitoringAlert[] {
  const alerts: MonitoringAlert[] = [];
  const pendingApprovalThreshold = readPositiveIntegerEnv(
    input.env.MONITORING_PENDING_APPROVAL_ALERT_THRESHOLD,
    defaultPendingApprovalAlertThreshold,
  );
  const queuedSmsMaxAgeMinutes = readPositiveIntegerEnv(
    input.env.MONITORING_QUEUED_SMS_MAX_AGE_MINUTES,
    defaultQueuedSmsMaxAgeMinutes,
  );
  const failedSmsThreshold = readPositiveIntegerEnv(
    input.env.MONITORING_FAILED_SMS_ALERT_THRESHOLD,
    defaultFailedSmsAlertThreshold,
  );
  const failedCallThreshold = readPositiveIntegerEnv(
    input.env.MONITORING_FAILED_CALL_ALERT_THRESHOLD,
    defaultFailedCallAlertThreshold,
  );

  if (input.runtime.status === "degraded") {
    alerts.push({
      code: "runtime_degraded",
      severity: "critical",
      message: "Required runtime configuration is missing.",
    });
  }

  if (input.pendingApprovalBookings >= pendingApprovalThreshold) {
    alerts.push({
      code: "pending_approvals_high",
      severity: "warning",
      message: `${input.pendingApprovalBookings} bookings are waiting for approval.`,
    });
  }

  if (
    input.oldestQueuedAgeMinutes !== null &&
    input.oldestQueuedAgeMinutes >= queuedSmsMaxAgeMinutes
  ) {
    alerts.push({
      code: "sms_queue_stale",
      severity: "warning",
      message: `Oldest queued SMS has been waiting ${input.oldestQueuedAgeMinutes} minutes.`,
    });
  }

  if (input.failedSmsMessagesLast24Hours >= failedSmsThreshold) {
    alerts.push({
      code: "sms_failures_detected",
      severity: "warning",
      message: `${input.failedSmsMessagesLast24Hours} SMS messages failed in the last 24 hours.`,
    });
  }

  if (input.failedCallCallbacksLast24Hours >= failedCallThreshold) {
    alerts.push({
      code: "call_failures_detected",
      severity: "warning",
      message: `${input.failedCallCallbacksLast24Hours} call callbacks were unsuccessful in the last 24 hours.`,
    });
  }

  return alerts;
}

function readPositiveIntegerEnv(rawValue: string | undefined, fallback: number): number {
  if (!rawValue) {
    return fallback;
  }

  const parsedValue = Number.parseInt(rawValue, 10);

  if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
    return fallback;
  }

  return parsedValue;
}
