import { prisma } from "@/server/prisma";

export type MonitoringRepositorySnapshot = {
  pendingApprovalBookings: number;
  confirmedBookingsToday: number;
  needsFollowUpBookings: number;
  queuedSmsMessages: number;
  failedSmsMessagesLast24Hours: number;
  oldestQueuedSmsCreatedAt: Date | null;
  callCallbacksLast24Hours: number;
  failedCallCallbacksLast24Hours: number;
};

export type MonitoringRepository = {
  getSnapshot(input: {
    businessId: string;
    businessDate: string;
    last24HoursSince: Date;
  }): Promise<MonitoringRepositorySnapshot>;
};

export const prismaMonitoringRepository: MonitoringRepository = {
  async getSnapshot(input) {
    const [
      pendingApprovalBookings,
      confirmedBookingsToday,
      needsFollowUpBookings,
      queuedSmsMessages,
      failedSmsMessagesLast24Hours,
      oldestQueuedSmsMessage,
      callCallbacksLast24Hours,
      failedCallCallbacksLast24Hours,
    ] = await Promise.all([
      prisma.booking.count({
        where: {
          businessId: input.businessId,
          status: "pending_approval",
        },
      }),
      prisma.booking.count({
        where: {
          businessId: input.businessId,
          businessDate: input.businessDate,
          status: "confirmed",
        },
      }),
      prisma.booking.count({
        where: {
          businessId: input.businessId,
          status: "needs_follow_up",
        },
      }),
      prisma.smsMessage.count({
        where: {
          businessId: input.businessId,
          status: "queued",
        },
      }),
      prisma.smsMessage.count({
        where: {
          businessId: input.businessId,
          status: "failed",
          updatedAt: {
            gte: input.last24HoursSince,
          },
        },
      }),
      prisma.smsMessage.findFirst({
        where: {
          businessId: input.businessId,
          status: "queued",
        },
        orderBy: {
          createdAt: "asc",
        },
        select: {
          createdAt: true,
        },
      }),
      prisma.callLog.count({
        where: {
          businessId: input.businessId,
          createdAt: {
            gte: input.last24HoursSince,
          },
        },
      }),
      prisma.callLog.count({
        where: {
          businessId: input.businessId,
          callStatus: {
            in: ["busy", "failed", "no-answer"],
          },
          createdAt: {
            gte: input.last24HoursSince,
          },
        },
      }),
    ]);

    return {
      pendingApprovalBookings,
      confirmedBookingsToday,
      needsFollowUpBookings,
      queuedSmsMessages,
      failedSmsMessagesLast24Hours,
      oldestQueuedSmsCreatedAt: oldestQueuedSmsMessage?.createdAt ?? null,
      callCallbacksLast24Hours,
      failedCallCallbacksLast24Hours,
    };
  },
};
