import { afterEach, describe, expect, it, vi } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";

import type { AdminAuditLogRepository } from "./adminAuditLogRepository";
import { getAdminAuditRequestMetadata, recordAdminAuditEvent } from "./recordAdminAuditLog";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("recordAdminAuditEvent", () => {
  it("records audit metadata from the request", async () => {
    vi.stubEnv("ADMIN_USERNAME", "owner");
    vi.stubEnv("ADMIN_PASSWORD", "password");
    vi.stubEnv("ADMIN_AUTH_SECRET", "secret");
    const records: unknown[] = [];
    const repository: AdminAuditLogRepository = {
      async record(input) {
        records.push(input);

        return {
          id: "audit_log_123",
          businessId: input.businessId,
          actor: input.actor,
          action: input.action,
          entityType: input.entityType ?? null,
          entityId: input.entityId ?? null,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          metadata: {
            status: "confirmed",
          },
          createdAt: new Date("2026-06-09T12:00:00.000Z"),
        };
      },
      async listRecent() {
        throw new Error("listRecent is not used in record tests");
      },
    };
    const request = new Request("http://localhost/api/admin/bookings/booking_123", {
      headers: {
        "user-agent": "Vitest",
        "x-forwarded-for": "203.0.113.10, 198.51.100.20",
      },
      method: "POST",
    });

    await recordAdminAuditEvent(
      request,
      {
        action: "booking_approved",
        entityType: "booking",
        entityId: "booking_123",
        metadata: {
          status: "confirmed",
        },
      },
      repository,
      purpleOliveBusinessProfile,
    );

    expect(records).toEqual([
      {
        businessId: "purple-olive-liverpool",
        actor: "owner",
        action: "booking_approved",
        entityType: "booking",
        entityId: "booking_123",
        ipAddress: "203.0.113.10",
        userAgent: "Vitest",
        metadata: {
          status: "confirmed",
        },
      },
    ]);
  });
});

describe("getAdminAuditRequestMetadata", () => {
  it("falls back to x-real-ip when x-forwarded-for is unavailable", () => {
    expect(
      getAdminAuditRequestMetadata(
        new Request("http://localhost", {
          headers: {
            "x-real-ip": "203.0.113.20",
          },
        }),
      ),
    ).toEqual({
      ipAddress: "203.0.113.20",
      userAgent: null,
    });
  });
});
