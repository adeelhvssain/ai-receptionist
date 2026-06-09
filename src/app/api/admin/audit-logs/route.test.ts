import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { listAdminAuditLogsPayload } from "@/server/adminAudit/listAdminAuditLogs";

import { GET } from "./route";

vi.mock("@/server/adminAudit/listAdminAuditLogs", () => ({
  listAdminAuditLogsPayload: vi.fn(),
}));

const mockedListAdminAuditLogsPayload = vi.mocked(listAdminAuditLogsPayload);

describe("GET /api/admin/audit-logs", () => {
  it("lists recent audit logs", async () => {
    mockedListAdminAuditLogsPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      limit: 10,
      auditLogs: [],
    });

    const response = await GET(new Request("http://localhost/api/admin/audit-logs?limit=10"));

    expect(mockedListAdminAuditLogsPayload).toHaveBeenCalledWith({
      limit: "10",
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      auditLogs: [],
      limit: 10,
    });
  });

  it("returns validation issues for invalid limits", async () => {
    mockedListAdminAuditLogsPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await GET(new Request("http://localhost/api/admin/audit-logs?limit=101"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });
});
