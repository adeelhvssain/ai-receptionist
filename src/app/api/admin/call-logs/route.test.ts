import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { listCallLogsPayload } from "@/server/twilio/listCallLogs";

import { GET } from "./route";

vi.mock("@/server/twilio/listCallLogs", () => ({
  listCallLogsPayload: vi.fn(),
}));

const mockedListCallLogsPayload = vi.mocked(listCallLogsPayload);

describe("GET /api/admin/call-logs", () => {
  it("lists recent call logs", async () => {
    mockedListCallLogsPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      limit: 10,
      callLogs: [],
    });

    const response = await GET(new Request("http://localhost/api/admin/call-logs?limit=10"));

    expect(mockedListCallLogsPayload).toHaveBeenCalledWith({
      limit: "10",
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      callLogs: [],
      limit: 10,
    });
  });

  it("returns validation issues for invalid limits", async () => {
    mockedListCallLogsPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await GET(new Request("http://localhost/api/admin/call-logs?limit=101"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });
});
