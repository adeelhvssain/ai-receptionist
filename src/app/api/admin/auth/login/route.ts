import { NextResponse } from "next/server";

import {
  adminSessionCookieName,
  adminSessionMaxAgeSeconds,
  createAdminSessionToken,
  getAdminAuthConfigFromEnv,
  validateAdminCredentials,
} from "@/lib/adminAuth";

type LoginPayload = {
  username?: unknown;
  password?: unknown;
};

export async function POST(request: Request): Promise<Response> {
  const config = getAdminAuthConfigFromEnv();

  if (!config) {
    return NextResponse.json(
      {
        error: "admin_auth_not_configured",
      },
      { status: 503 },
    );
  }

  const payload = (await request.json()) as LoginPayload;
  const username = typeof payload.username === "string" ? payload.username : "";
  const password = typeof payload.password === "string" ? payload.password : "";

  if (!validateAdminCredentials({ username, password }, config)) {
    return NextResponse.json(
      {
        error: "invalid_credentials",
      },
      { status: 401 },
    );
  }

  const response = NextResponse.json({
    ok: true,
  });
  response.cookies.set(adminSessionCookieName, await createAdminSessionToken(config), {
    httpOnly: true,
    maxAge: adminSessionMaxAgeSeconds,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return response;
}
