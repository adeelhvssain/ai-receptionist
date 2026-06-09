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
};
