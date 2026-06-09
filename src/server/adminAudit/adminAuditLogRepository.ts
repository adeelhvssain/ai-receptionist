import type { AdminAuditAction, AdminAuditLog, Prisma } from "@prisma/client";

import { prisma } from "@/server/prisma";

export type RecordAdminAuditLogInput = {
  businessId: string;
  actor: string;
  action: AdminAuditAction;
  entityType?: string;
  entityId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export type ListAdminAuditLogsInput = {
  businessId: string;
  limit: number;
};

export type PersistedAdminAuditLog = AdminAuditLog;

export type AdminAuditLogRepository = {
  record(input: RecordAdminAuditLogInput): Promise<PersistedAdminAuditLog>;
  listRecent(input: ListAdminAuditLogsInput): Promise<PersistedAdminAuditLog[]>;
};

export const prismaAdminAuditLogRepository: AdminAuditLogRepository = {
  async record(input) {
    return prisma.adminAuditLog.create({
      data: {
        businessId: input.businessId,
        actor: input.actor,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        metadata: input.metadata,
      },
    });
  },
  async listRecent(input) {
    return prisma.adminAuditLog.findMany({
      where: {
        businessId: input.businessId,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: input.limit,
    });
  },
};
