import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { CallLogRepository, UpsertCallLogInput } from "@/server/twilio/callLogRepository";

import { recordCallStatusCallback } from "./recordCallStatusCallback";

describe("recordCallStatusCallback", () => {
  it("maps Twilio form fields to a persisted call log", async () => {
    const upserts: UpsertCallLogInput[] = [];
    const repository: CallLogRepository = {
      async listRecent() {
        throw new Error("listRecent is not used in record callback tests");
      },
      async upsert(input) {
        upserts.push(input);
        return {
          id: "call_log_123",
          businessId: input.business.id,
          twilioCallSid: input.call.twilioCallSid,
          accountSid: input.call.accountSid ?? null,
          fromNumber: input.call.fromNumber ?? null,
          toNumber: input.call.toNumber ?? null,
          callStatus: input.call.callStatus,
          direction: input.call.direction ?? null,
          callbackSource: input.call.callbackSource ?? null,
          sequenceNumber: input.call.sequenceNumber ?? null,
          callDurationSeconds: input.call.callDurationSeconds ?? null,
          durationMinutes: input.call.durationMinutes ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
    };

    const response = await recordCallStatusCallback(
      new URLSearchParams({
        AccountSid: "AC123",
        CallSid: "CA123",
        CallStatus: "completed",
        From: "+447700900000",
        To: "+441234567890",
        Direction: "inbound",
        CallbackSource: "call-progress-events",
        SequenceNumber: "2",
        CallDuration: "42",
        Duration: "1",
      }),
      repository,
      purpleOliveBusinessProfile,
    );

    expect(response).toEqual({
      ok: true,
      callLog: {
        id: "call_log_123",
        twilioCallSid: "CA123",
        callStatus: "completed",
      },
    });
    expect(upserts[0]).toMatchObject({
      call: {
        twilioCallSid: "CA123",
        callStatus: "completed",
        sequenceNumber: 2,
        callDurationSeconds: 42,
        durationMinutes: 1,
        rawPayload: {
          CallSid: "CA123",
          CallStatus: "completed",
        },
      },
    });
  });

  it("rejects callbacks without required Twilio fields", async () => {
    await expect(recordCallStatusCallback(new URLSearchParams())).rejects.toThrow();
  });
});
