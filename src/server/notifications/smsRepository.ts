import type { SmsMessagePurpose, SmsMessageStatus } from "@prisma/client";

import { prisma } from "@/server/prisma";

export type PersistSmsMessageInput = {
  businessId: string;
  bookingId?: string;
  customerId?: string;
  toNumber: string;
  body: string;
  purpose: SmsMessagePurpose;
  status?: SmsMessageStatus;
};

export type PersistedSmsMessage = {
  id: string;
  businessId: string;
  bookingId: string | null;
  customerId: string | null;
  toNumber: string;
  body: string;
  purpose: SmsMessagePurpose;
  status: SmsMessageStatus;
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: Date;
};

export type SmsRepository = {
  create(input: PersistSmsMessageInput): Promise<PersistedSmsMessage>;
  listQueued(input: { limit: number }): Promise<PersistedSmsMessage[]>;
  markSent(input: { id: string; providerMessageId: string }): Promise<PersistedSmsMessage>;
  markFailed(input: { id: string; errorMessage: string }): Promise<PersistedSmsMessage>;
};

export const prismaSmsRepository: SmsRepository = {
  async create(input) {
    return prisma.smsMessage.create({
      data: {
        businessId: input.businessId,
        bookingId: input.bookingId,
        customerId: input.customerId,
        toNumber: input.toNumber,
        body: input.body,
        purpose: input.purpose,
        status: input.status ?? "queued",
      },
      select: {
        id: true,
        businessId: true,
        bookingId: true,
        customerId: true,
        toNumber: true,
        body: true,
        purpose: true,
        status: true,
        providerMessageId: true,
        errorMessage: true,
        createdAt: true,
      },
    });
  },

  async listQueued(input) {
    return prisma.smsMessage.findMany({
      where: {
        status: "queued",
      },
      orderBy: {
        createdAt: "asc",
      },
      take: input.limit,
      select: smsMessageSelect,
    });
  },

  async markSent(input) {
    return prisma.smsMessage.update({
      where: {
        id: input.id,
      },
      data: {
        status: "sent",
        providerMessageId: input.providerMessageId,
        errorMessage: null,
      },
      select: smsMessageSelect,
    });
  },

  async markFailed(input) {
    return prisma.smsMessage.update({
      where: {
        id: input.id,
      },
      data: {
        status: "failed",
        errorMessage: input.errorMessage,
      },
      select: smsMessageSelect,
    });
  },
};

const smsMessageSelect = {
  id: true,
  businessId: true,
  bookingId: true,
  customerId: true,
  toNumber: true,
  body: true,
  purpose: true,
  status: true,
  providerMessageId: true,
  errorMessage: true,
  createdAt: true,
} as const;
