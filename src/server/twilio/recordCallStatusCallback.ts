import { z } from "zod";

import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import { prismaCallLogRepository, type CallLogRepository } from "@/server/twilio/callLogRepository";

const callStatusCallbackSchema = z.object({
  AccountSid: z.string().min(1).optional(),
  CallSid: z.string().min(1),
  CallStatus: z.string().min(1),
  From: z.string().min(1).optional(),
  To: z.string().min(1).optional(),
  Direction: z.string().min(1).optional(),
  CallbackSource: z.string().min(1).optional(),
  SequenceNumber: z.coerce.number().int().optional(),
  CallDuration: z.coerce.number().int().nonnegative().optional(),
  Duration: z.coerce.number().int().nonnegative().optional(),
});

export type RecordCallStatusCallbackResult = {
  ok: true;
  callLog: {
    id: string;
    twilioCallSid: string;
    callStatus: string;
  };
};

export async function recordCallStatusCallback(
  formData: URLSearchParams,
  repository: CallLogRepository = prismaCallLogRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
): Promise<RecordCallStatusCallbackResult> {
  const rawPayload = Object.fromEntries(formData.entries());
  const parsedPayload = callStatusCallbackSchema.parse(rawPayload);
  const callLog = await repository.upsert({
    business: businessProfile,
    call: {
      twilioCallSid: parsedPayload.CallSid,
      accountSid: parsedPayload.AccountSid,
      fromNumber: parsedPayload.From,
      toNumber: parsedPayload.To,
      callStatus: parsedPayload.CallStatus,
      direction: parsedPayload.Direction,
      callbackSource: parsedPayload.CallbackSource,
      sequenceNumber: parsedPayload.SequenceNumber,
      callDurationSeconds: parsedPayload.CallDuration,
      durationMinutes: parsedPayload.Duration,
      rawPayload,
    },
  });

  return {
    ok: true,
    callLog: {
      id: callLog.id,
      twilioCallSid: callLog.twilioCallSid,
      callStatus: callLog.callStatus,
    },
  };
}
