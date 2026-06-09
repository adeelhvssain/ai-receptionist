import { describe, expect, it } from "vitest";

import type { PersistedSmsMessage, SmsRepository } from "@/server/notifications/smsRepository";
import type { SmsSender } from "@/server/notifications/twilioSmsClient";

import { dispatchQueuedSms } from "./dispatchQueuedSms";

function makeSmsMessage(overrides: Partial<PersistedSmsMessage> = {}): PersistedSmsMessage {
  return {
    id: "sms_123",
    businessId: "purple-olive-liverpool",
    bookingId: "booking_123",
    customerId: "customer_123",
    toNumber: "+447700900000",
    body: "Hello",
    purpose: "booking_confirmed",
    status: "queued",
    providerMessageId: null,
    errorMessage: null,
    createdAt: new Date("2026-06-08T12:00:00.000Z"),
    ...overrides,
  };
}

function createFakeRepository(messages: PersistedSmsMessage[]): {
  repository: SmsRepository;
  sentIds: string[];
  failedIds: string[];
  listLimits: number[];
} {
  const sentIds: string[] = [];
  const failedIds: string[] = [];
  const listLimits: number[] = [];

  return {
    sentIds,
    failedIds,
    listLimits,
    repository: {
      async create() {
        throw new Error("create is not used in dispatch tests");
      },
      async listQueued(input) {
        listLimits.push(input.limit);
        return messages.slice(0, input.limit);
      },
      async markSent(input) {
        sentIds.push(`${input.id}:${input.providerMessageId}`);
        return makeSmsMessage({
          id: input.id,
          status: "sent",
          providerMessageId: input.providerMessageId,
        });
      },
      async markFailed(input) {
        failedIds.push(`${input.id}:${input.errorMessage}`);
        return makeSmsMessage({
          id: input.id,
          status: "failed",
          errorMessage: input.errorMessage,
        });
      },
    },
  };
}

describe("dispatchQueuedSms", () => {
  it("does not inspect queued messages when SMS sending is disabled", async () => {
    const { repository, listLimits } = createFakeRepository([makeSmsMessage()]);

    await expect(dispatchQueuedSms({}, repository, null)).resolves.toEqual({
      enabled: false,
      attempted: 0,
      sent: 0,
      failed: 0,
    });
    expect(listLimits).toEqual([]);
  });

  it("sends queued messages and marks them sent", async () => {
    const { repository, sentIds, listLimits } = createFakeRepository([makeSmsMessage()]);
    const sender: SmsSender = {
      async send(input) {
        expect(input).toEqual({
          toNumber: "+447700900000",
          body: "Hello",
        });

        return {
          providerMessageId: "SM123",
        };
      },
    };

    await expect(dispatchQueuedSms({ limit: 5 }, repository, sender)).resolves.toEqual({
      enabled: true,
      attempted: 1,
      sent: 1,
      failed: 0,
    });
    expect(listLimits).toEqual([5]);
    expect(sentIds).toEqual(["sms_123:SM123"]);
  });

  it("marks failed sends without stopping the batch", async () => {
    const { repository, failedIds } = createFakeRepository([makeSmsMessage()]);
    const sender: SmsSender = {
      async send() {
        throw new Error("Twilio said no");
      },
    };

    await expect(dispatchQueuedSms({}, repository, sender)).resolves.toEqual({
      enabled: true,
      attempted: 1,
      sent: 0,
      failed: 1,
    });
    expect(failedIds).toEqual(["sms_123:Twilio said no"]);
  });
});
