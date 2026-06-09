import type { AdminAuditAction, Prisma } from "@prisma/client";
import { z } from "zod";

import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaAdminAuditLogRepository,
  type AdminAuditLogRepository,
  type PersistedAdminAuditLog,
} from "@/server/adminAudit/adminAuditLogRepository";

const defaultAuditLogLimit = 25;
const maxAuditLogLimit = 100;

const listAdminAuditLogsPayloadSchema = z.object({
  limit: z.coerce.number().int().positive().max(maxAuditLogLimit).optional(),
});

export type AdminAuditLogSummary = {
  id: string;
  actor: string;
  action: AdminAuditAction;
  entityType: string | null;
  entityId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt: string;
};

export type ListAdminAuditLogsResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  limit: number;
  auditLogs: AdminAuditLogSummary[];
};

export async function listAdminAuditLogsPayload(
  payload: unknown,
  repository: AdminAuditLogRepository = prismaAdminAuditLogRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
): Promise<ListAdminAuditLogsResponse> {
  const parsedPayload = listAdminAuditLogsPayloadSchema.parse(payload);
  const limit = parsedPayload.limit ?? defaultAuditLogLimit;
  const auditLogs = await repository.listRecent({
    businessId: businessProfile.id,
    limit,
  });

  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    limit,
    auditLogs: auditLogs.map(toAdminAuditLogSummary),
  };
}

function toAdminAuditLogSummary(auditLog: PersistedAdminAuditLog): AdminAuditLogSummary {
  return {
    id: auditLog.id,
    actor: auditLog.actor,
    action: auditLog.action,
    entityType: auditLog.entityType,
    entityId: auditLog.entityId,
    ipAddress: auditLog.ipAddress,
    userAgent: auditLog.userAgent,
    metadata: auditLog.metadata,
    createdAt: auditLog.createdAt.toISOString(),
  };
}
