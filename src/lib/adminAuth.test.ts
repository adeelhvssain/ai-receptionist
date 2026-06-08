import { describe, expect, it } from "vitest";

import {
  createAdminSessionToken,
  getAdminAuthConfigFromEnv,
  validateAdminCredentials,
  verifyAdminSessionToken,
  type AdminAuthConfig,
} from "./adminAuth";

const config: AdminAuthConfig = {
  username: "admin",
  password: "correct horse battery staple",
  secret: "local-secret-for-tests",
};

describe("adminAuth", () => {
  it("creates and verifies an admin session token", async () => {
    const token = await createAdminSessionToken(config, new Date("2026-06-08T12:00:00.000Z"));

    await expect(
      verifyAdminSessionToken(token, config, new Date("2026-06-08T12:05:00.000Z")),
    ).resolves.toBe(true);
  });

  it("rejects expired admin session tokens", async () => {
    const token = await createAdminSessionToken(config, new Date("2026-06-08T12:00:00.000Z"));

    await expect(
      verifyAdminSessionToken(token, config, new Date("2026-06-08T20:00:01.000Z")),
    ).resolves.toBe(false);
  });

  it("rejects tampered admin session tokens", async () => {
    const token = await createAdminSessionToken(config, new Date("2026-06-08T12:00:00.000Z"));

    await expect(
      verifyAdminSessionToken(`${token}tampered`, config, new Date("2026-06-08T12:05:00.000Z")),
    ).resolves.toBe(false);
  });

  it("validates configured credentials", () => {
    expect(validateAdminCredentials({ username: "admin", password: config.password }, config)).toBe(
      true,
    );
    expect(validateAdminCredentials({ username: "admin", password: "wrong" }, config)).toBe(false);
  });

  it("returns null when auth env is incomplete", () => {
    expect(
      getAdminAuthConfigFromEnv({
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "password",
      }),
    ).toBeNull();
  });
});
