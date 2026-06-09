import { describe, expect, it } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";

import type { AdminAuditLogRepository, PersistedAdminAuditLog } from "./adminAuditLogRepository";
import { listAdminAuditLogsPayload } from "./listAdminAuditLogs";

function makeAuditLog(overrides: Partial<PersistedAdminAuditLog> = {}): PersistedAdminAuditLog {
  return {
    id: "audit_log_123",
    businessId: "purple-olive-liverpool",
    actor: "admin",
    action: "booking_amended",
    entityType: "booking",
    entityId: "booking_123",
    ipAddress: "203.0.113.10",
    userAgent: "Vitest",
    metadata: {
      status: "confirmed",
    },
    createdAt: new Date("2026-06-09T12:00:00.000Z"),
    ...overrides,
  };
}

describe("listAdminAuditLogsPayload", () => {
  it("lists recent audit logs for the business", async () => {
    const repository: AdminAuditLogRepository = {
      async record() {
        throw new Error("record is not used in list tests");
      },
      async listRecent(input) {
        expect(input).toEqual({
          businessId: "purple-olive-liverpool",
          limit: 10,
        });

        return [makeAuditLog()];
      },
    };

    await expect(
      listAdminAuditLogsPayload({ limit: "10" }, repository, purpleOliveBusinessProfile),
    ).resolves.toMatchObject({
      business: {
        id: "purple-olive-liverpool",
      },
      limit: 10,
      auditLogs: [
        {
          id: "audit_log_123",
          actor: "admin",
          action: "booking_amended",
          entityId: "booking_123",
          createdAt: "2026-06-09T12:00:00.000Z",
        },
      ],
    });
  });

  it("defaults the limit", async () => {
    const repository: AdminAuditLogRepository = {
      async record() {
        throw new Error("record is not used in list tests");
      },
      async listRecent(input) {
        expect(input.limit).toBe(25);

        return [];
      },
    };

    await expect(
      listAdminAuditLogsPayload({}, repository, purpleOliveBusinessProfile),
    ).resolves.toMatchObject({
      limit: 25,
      auditLogs: [],
    });
  });
});
