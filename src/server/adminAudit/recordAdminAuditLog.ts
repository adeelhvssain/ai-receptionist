import type { AdminAuditAction, Prisma } from "@prisma/client";

import type { BusinessProfile } from "@/lib/businessProfile";
import { getAdminAuthConfigFromEnv } from "@/lib/adminAuth";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";
import {
  prismaAdminAuditLogRepository,
  type AdminAuditLogRepository,
  type PersistedAdminAuditLog,
} from "@/server/adminAudit/adminAuditLogRepository";

export type RecordAdminAuditEventInput = {
  action: AdminAuditAction;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
};

export async function recordAdminAuditEvent(
  request: Request,
  input: RecordAdminAuditEventInput,
  repository: AdminAuditLogRepository = prismaAdminAuditLogRepository,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
): Promise<PersistedAdminAuditLog> {
  const requestMetadata = getAdminAuditRequestMetadata(request);

  return repository.record({
    businessId: businessProfile.id,
    actor: getAdminAuditActor(),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    ipAddress: requestMetadata.ipAddress,
    userAgent: requestMetadata.userAgent,
    metadata: input.metadata,
  });
}

export function getAdminAuditRequestMetadata(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  return {
    ipAddress:
      firstForwardedIp(request.headers.get("x-forwarded-for")) ?? request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

function getAdminAuditActor(): string {
  return getAdminAuthConfigFromEnv()?.username ?? "admin";
}

function firstForwardedIp(value: string | null): string | null {
  const firstValue = value?.split(",")[0]?.trim();

  return firstValue || null;
}
