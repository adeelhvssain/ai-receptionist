import { z } from "zod";

import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaCallLogRepository,
  type CallLogRepository,
  type PersistedCallLog,
} from "@/server/twilio/callLogRepository";

const defaultCallLogLimit = 25;
const maxCallLogLimit = 100;

const listCallLogsPayloadSchema = z.object({
  limit: z.coerce.number().int().positive().max(maxCallLogLimit).optional(),
});

export type AdminCallLogSummary = {
  id: string;
  twilioCallSid: string;
  accountSid: string | null;
  fromNumber: string | null;
  toNumber: string | null;
  callStatus: string;
  direction: string | null;
  callbackSource: string | null;
  sequenceNumber: number | null;
  callDurationSeconds: number | null;
  durationMinutes: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ListCallLogsResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  limit: number;
  callLogs: AdminCallLogSummary[];
};

export async function listCallLogsPayload(
  payload: unknown,
  repository: CallLogRepository = prismaCallLogRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
): Promise<ListCallLogsResponse> {
  const parsedPayload = listCallLogsPayloadSchema.parse(payload);
  const limit = parsedPayload.limit ?? defaultCallLogLimit;
  const callLogs = await repository.listRecent({
    businessId: businessProfile.id,
    limit,
  });

  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    limit,
    callLogs: callLogs.map(toAdminCallLogSummary),
  };
}

function toAdminCallLogSummary(callLog: PersistedCallLog): AdminCallLogSummary {
  return {
    id: callLog.id,
    twilioCallSid: callLog.twilioCallSid,
    accountSid: callLog.accountSid,
    fromNumber: callLog.fromNumber,
    toNumber: callLog.toNumber,
    callStatus: callLog.callStatus,
    direction: callLog.direction,
    callbackSource: callLog.callbackSource,
    sequenceNumber: callLog.sequenceNumber,
    callDurationSeconds: callLog.callDurationSeconds,
    durationMinutes: callLog.durationMinutes,
    createdAt: callLog.createdAt.toISOString(),
    updatedAt: callLog.updatedAt.toISOString(),
  };
}
