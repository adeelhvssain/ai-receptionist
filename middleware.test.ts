import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  adminSessionCookieName,
  createAdminSessionToken,
  type AdminAuthConfig,
} from "@/lib/adminAuth";

import { middleware } from "./middleware";

const authConfig: AdminAuthConfig = {
  username: "admin",
  password: "password",
  secret: "test-secret",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("middleware", () => {
  it("allows public admin auth paths", async () => {
    const response = await middleware(new NextRequest("http://localhost/admin/login"));

    expect(response.status).toBe(200);
  });

  it("redirects admin pages to login when auth is not configured", async () => {
    const response = await middleware(new NextRequest("http://localhost/admin/bookings"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/admin/login");
    expect(response.headers.get("location")).toContain("admin_auth_not_configured");
  });

  it("returns unauthorized JSON for admin API requests without a session", async () => {
    vi.stubEnv("ADMIN_USERNAME", authConfig.username);
    vi.stubEnv("ADMIN_PASSWORD", authConfig.password);
    vi.stubEnv("ADMIN_AUTH_SECRET", authConfig.secret);

    const response = await middleware(new NextRequest("http://localhost/api/admin/bookings"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: "admin_auth_required",
    });
  });

  it("allows admin requests with a valid session", async () => {
    vi.stubEnv("ADMIN_USERNAME", authConfig.username);
    vi.stubEnv("ADMIN_PASSWORD", authConfig.password);
    vi.stubEnv("ADMIN_AUTH_SECRET", authConfig.secret);
    const sessionToken = await createAdminSessionToken(authConfig);

    const response = await middleware(
      new NextRequest("http://localhost/admin/bookings", {
        headers: {
          cookie: `${adminSessionCookieName}=${sessionToken}`,
        },
      }),
    );

    expect(response.status).toBe(200);
  });
});
