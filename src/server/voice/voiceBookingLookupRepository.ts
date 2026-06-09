import type { ApprovalReason, BookingStatus } from "@prisma/client";

import { prisma } from "@/server/prisma";

export type VoiceBookingLookup = {
  id: string;
  startsAt: Date;
  businessDate: string;
  partySize: number;
  status: BookingStatus;
  approvalReasons: ApprovalReason[];
  notes: string | null;
  createdAt: Date;
  customer: {
    id: string;
    name: string;
    phoneNumber: string;
  };
};

export type VoiceBookingLookupRepository = {
  listActiveByPhoneNumber(input: {
    businessId: string;
    phoneNumber: string;
    businessDate?: string;
    limit: number;
    now: Date;
  }): Promise<VoiceBookingLookup[]>;
};

const activeVoiceBookingStatuses = ["confirmed", "pending_approval", "needs_follow_up"] as const;

const voiceBookingLookupSelect = {
  id: true,
  startsAt: true,
  businessDate: true,
  partySize: true,
  status: true,
  approvalReasons: true,
  notes: true,
  createdAt: true,
  customer: {
    select: {
      id: true,
      name: true,
      phoneNumber: true,
    },
  },
} as const;

export const prismaVoiceBookingLookupRepository: VoiceBookingLookupRepository = {
  async listActiveByPhoneNumber(input) {
    return prisma.booking.findMany({
      where: {
        businessId: input.businessId,
        businessDate: input.businessDate,
        startsAt: input.businessDate ? undefined : { gte: input.now },
        status: {
          in: [...activeVoiceBookingStatuses],
        },
        customer: {
          phoneNumber: input.phoneNumber,
        },
      },
      orderBy: [
        {
          startsAt: "asc",
        },
        {
          createdAt: "asc",
        },
      ],
      take: input.limit,
      select: voiceBookingLookupSelect,
    });
  },
};
