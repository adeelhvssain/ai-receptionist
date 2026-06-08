import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/health", () => {
  it("returns ok when required runtime config is present", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("ADMIN_USERNAME", "admin");
    vi.stubEnv("ADMIN_PASSWORD", "password");
    vi.stubEnv("ADMIN_AUTH_SECRET", "secret");

    const response = GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      service: "purple-olive-ai-receptionist",
      status: "ok",
      checks: {
        database: {
          configured: true,
        },
        adminAuth: {
          configured: true,
        },
      },
    });
  });

  it("returns unavailable when required runtime config is missing", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("ADMIN_USERNAME", "");
    vi.stubEnv("ADMIN_PASSWORD", "");
    vi.stubEnv("ADMIN_AUTH_SECRET", "");

    const response = GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      status: "degraded",
      checks: {
        database: {
          configured: false,
        },
        adminAuth: {
          configured: false,
        },
      },
    });
  });
});
