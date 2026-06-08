import { afterEach, describe, expect, it, vi } from "vitest";

import { adminSessionCookieName } from "@/lib/adminAuth";

import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/admin/auth/login", () => {
  it("sets an admin session cookie for valid credentials", async () => {
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", "password");
    vi.stubEnv("ADMIN_AUTH_SECRET", "test-secret");

    const response = await POST(
      new Request("http://localhost/api/admin/auth/login", {
        body: JSON.stringify({
          username: "admin",
          password: "password",
        }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain(adminSessionCookieName);
    await expect(response.json()).resolves.toEqual({
      ok: true,
    });
  });

  it("rejects invalid credentials", async () => {
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", "password");
    vi.stubEnv("ADMIN_AUTH_SECRET", "test-secret");

    const response = await POST(
      new Request("http://localhost/api/admin/auth/login", {
        body: JSON.stringify({
          username: "admin",
          password: "wrong",
        }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_credentials",
    });
  });

  it("returns unavailable when admin auth is not configured", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/auth/login", {
        body: JSON.stringify({
          username: "admin",
          password: "password",
        }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: "admin_auth_not_configured",
    });
  });
});
