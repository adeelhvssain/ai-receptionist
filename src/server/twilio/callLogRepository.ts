import type { Prisma } from "@prisma/client";

import type { BusinessProfile } from "@/lib/businessProfile";
import { prisma } from "@/server/prisma";

export type UpsertCallLogInput = {
  business: BusinessProfile;
  call: {
    twilioCallSid: string;
    accountSid?: string;
    fromNumber?: string;
    toNumber?: string;
    callStatus: string;
    direction?: string;
    callbackSource?: string;
    sequenceNumber?: number;
    callDurationSeconds?: number;
    durationMinutes?: number;
    rawPayload: Prisma.InputJsonValue;
  };
};

export type PersistedCallLog = {
  id: string;
  businessId: string;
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
  createdAt: Date;
  updatedAt: Date;
};

export type CallLogRepository = {
  listRecent(input: { businessId: string; limit: number }): Promise<PersistedCallLog[]>;
  upsert(input: UpsertCallLogInput): Promise<PersistedCallLog>;
};

const callLogSelect = {
  id: true,
  businessId: true,
  twilioCallSid: true,
  accountSid: true,
  fromNumber: true,
  toNumber: true,
  callStatus: true,
  direction: true,
  callbackSource: true,
  sequenceNumber: true,
  callDurationSeconds: true,
  durationMinutes: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const prismaCallLogRepository: CallLogRepository = {
  async listRecent(input) {
    return prisma.callLog.findMany({
      where: {
        businessId: input.businessId,
      },
      orderBy: [
        {
          updatedAt: "desc",
        },
        {
          createdAt: "desc",
        },
      ],
      take: input.limit,
      select: callLogSelect,
    });
  },

  async upsert(input) {
    const business = await prisma.business.upsert({
      where: {
        id: input.business.id,
      },
      update: {
        name: input.business.name,
        address: input.business.address,
        phoneNumber: input.business.phoneNumber,
        timeZone: input.business.bookingPolicy.timeZone,
      },
      create: {
        id: input.business.id,
        name: input.business.name,
        address: input.business.address,
        phoneNumber: input.business.phoneNumber,
        timeZone: input.business.bookingPolicy.timeZone,
      },
    });

    return prisma.callLog.upsert({
      where: {
        twilioCallSid: input.call.twilioCallSid,
      },
      update: {
        accountSid: input.call.accountSid,
        fromNumber: input.call.fromNumber,
        toNumber: input.call.toNumber,
        callStatus: input.call.callStatus,
        direction: input.call.direction,
        callbackSource: input.call.callbackSource,
        sequenceNumber: input.call.sequenceNumber,
        callDurationSeconds: input.call.callDurationSeconds,
        durationMinutes: input.call.durationMinutes,
        rawPayload: input.call.rawPayload,
      },
      create: {
        businessId: business.id,
        twilioCallSid: input.call.twilioCallSid,
        accountSid: input.call.accountSid,
        fromNumber: input.call.fromNumber,
        toNumber: input.call.toNumber,
        callStatus: input.call.callStatus,
        direction: input.call.direction,
        callbackSource: input.call.callbackSource,
        sequenceNumber: input.call.sequenceNumber,
        callDurationSeconds: input.call.callDurationSeconds,
        durationMinutes: input.call.durationMinutes,
        rawPayload: input.call.rawPayload,
      },
      select: callLogSelect,
    });
  },
};
