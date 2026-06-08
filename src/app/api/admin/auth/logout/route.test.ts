import { describe, expect, it } from "vitest";

import { adminSessionCookieName } from "@/lib/adminAuth";

import { POST } from "./route";

describe("POST /api/admin/auth/logout", () => {
  it("clears the admin session cookie", async () => {
    const response = await POST();

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain(adminSessionCookieName);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    await expect(response.json()).resolves.toEqual({
      ok: true,
    });
  });
});
