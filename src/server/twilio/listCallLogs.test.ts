import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type { CallLogRepository, PersistedCallLog } from "@/server/twilio/callLogRepository";

import { listCallLogsPayload } from "./listCallLogs";

function makeCallLog(overrides: Partial<PersistedCallLog> = {}): PersistedCallLog {
  return {
    id: "call_log_123",
    businessId: "purple-olive-liverpool",
    twilioCallSid: "CA123",
    accountSid: "AC123",
    fromNumber: "+447700900000",
    toNumber: "+441234567890",
    callStatus: "completed",
    direction: "inbound",
    callbackSource: "call-progress-events",
    sequenceNumber: 2,
    callDurationSeconds: 42,
    durationMinutes: 1,
    createdAt: new Date("2026-06-09T12:00:00.000Z"),
    updatedAt: new Date("2026-06-09T12:01:00.000Z"),
    ...overrides,
  };
}

function createFakeRepository(callLogs: PersistedCallLog[]): {
  repository: CallLogRepository;
  listInputs: Array<{ businessId: string; limit: number }>;
} {
  const listInputs: Array<{ businessId: string; limit: number }> = [];

  return {
    listInputs,
    repository: {
      async listRecent(input) {
        listInputs.push(input);
        return callLogs;
      },
      async upsert() {
        throw new Error("upsert is not used in list tests");
      },
    },
  };
}

describe("listCallLogsPayload", () => {
  it("lists recent call logs with a default limit", async () => {
    const { repository, listInputs } = createFakeRepository([makeCallLog()]);

    const response = await listCallLogsPayload({}, repository, purpleOliveBusinessProfile);

    expect(listInputs).toEqual([
      {
        businessId: "purple-olive-liverpool",
        limit: 25,
      },
    ]);
    expect(response).toEqual({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      limit: 25,
      callLogs: [
        {
          id: "call_log_123",
          twilioCallSid: "CA123",
          accountSid: "AC123",
          fromNumber: "+447700900000",
          toNumber: "+441234567890",
          callStatus: "completed",
          direction: "inbound",
          callbackSource: "call-progress-events",
          sequenceNumber: 2,
          callDurationSeconds: 42,
          durationMinutes: 1,
          createdAt: "2026-06-09T12:00:00.000Z",
          updatedAt: "2026-06-09T12:01:00.000Z",
        },
      ],
    });
  });

  it("accepts a custom limit", async () => {
    const { repository, listInputs } = createFakeRepository([]);

    await listCallLogsPayload({ limit: "10" }, repository, purpleOliveBusinessProfile);

    expect(listInputs[0]?.limit).toBe(10);
  });

  it("rejects invalid limits", async () => {
    const { repository } = createFakeRepository([]);

    await expect(
      listCallLogsPayload({ limit: "101" }, repository, purpleOliveBusinessProfile),
    ).rejects.toThrow();
  });
});
