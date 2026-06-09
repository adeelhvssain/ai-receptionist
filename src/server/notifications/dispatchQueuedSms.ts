import {
  createTwilioSmsSender,
  getTwilioSmsConfigFromEnv,
  type SmsSender,
} from "@/server/notifications/twilioSmsClient";
import { prismaSmsRepository, type SmsRepository } from "@/server/notifications/smsRepository";

const defaultDispatchLimit = 10;
const maxDispatchLimit = 50;

export type DispatchQueuedSmsInput = {
  limit?: number;
};

export type DispatchQueuedSmsResult = {
  enabled: boolean;
  attempted: number;
  sent: number;
  failed: number;
};

export async function dispatchQueuedSms(
  input: DispatchQueuedSmsInput = {},
  repository: SmsRepository = prismaSmsRepository,
  smsSender: SmsSender | null = senderFromEnv(),
): Promise<DispatchQueuedSmsResult> {
  if (!smsSender) {
    return {
      enabled: false,
      attempted: 0,
      sent: 0,
      failed: 0,
    };
  }

  const queuedMessages = await repository.listQueued({
    limit: normaliseLimit(input.limit),
  });
  let sent = 0;
  let failed = 0;

  for (const message of queuedMessages) {
    try {
      const result = await smsSender.send({
        toNumber: message.toNumber,
        body: message.body,
      });
      await repository.markSent({
        id: message.id,
        providerMessageId: result.providerMessageId,
      });
      sent += 1;
    } catch (error) {
      await repository.markFailed({
        id: message.id,
        errorMessage: error instanceof Error ? error.message : "Unknown SMS dispatch error",
      });
      failed += 1;
    }
  }

  return {
    enabled: true,
    attempted: queuedMessages.length,
    sent,
    failed,
  };
}

function senderFromEnv(): SmsSender | null {
  const config = getTwilioSmsConfigFromEnv();

  return config ? createTwilioSmsSender(config) : null;
}

function normaliseLimit(limit: number | undefined): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) {
    return defaultDispatchLimit;
  }

  return Math.min(limit, maxDispatchLimit);
}
