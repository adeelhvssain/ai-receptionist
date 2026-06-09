import { describe, expect, it, vi } from "vitest";

import { dispatchQueuedSms } from "@/server/notifications/dispatchQueuedSms";

import { POST } from "./route";

vi.mock("@/server/notifications/dispatchQueuedSms", () => ({
  dispatchQueuedSms: vi.fn(),
}));

const mockedDispatchQueuedSms = vi.mocked(dispatchQueuedSms);

describe("POST /api/admin/sms/dispatch", () => {
  it("dispatches queued SMS messages", async () => {
    mockedDispatchQueuedSms.mockResolvedValueOnce({
      enabled: true,
      attempted: 1,
      sent: 1,
      failed: 0,
    });

    const response = await POST(
      new Request("http://localhost/api/admin/sms/dispatch", {
        body: JSON.stringify({
          limit: 5,
        }),
        method: "POST",
      }),
    );

    expect(mockedDispatchQueuedSms).toHaveBeenCalledWith({
      limit: 5,
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      enabled: true,
      attempted: 1,
      sent: 1,
      failed: 0,
    });
  });

  it("returns validation errors for invalid payloads", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/sms/dispatch", {
        body: JSON.stringify({
          limit: 100,
        }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });
});
