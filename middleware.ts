import { NextResponse, type NextRequest } from "next/server";

import {
  adminSessionCookieName,
  getAdminAuthConfigFromEnv,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";

const publicAdminPaths = new Set([
  "/admin/login",
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
]);

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;

  if (publicAdminPaths.has(pathname)) {
    return NextResponse.next();
  }

  const config = getAdminAuthConfigFromEnv();

  if (!config) {
    return unauthorizedResponse(request, "admin_auth_not_configured");
  }

  const sessionToken = request.cookies.get(adminSessionCookieName)?.value;
  const hasValidSession = await verifyAdminSessionToken(sessionToken, config);

  if (hasValidSession) {
    return NextResponse.next();
  }

  return unauthorizedResponse(request, "admin_auth_required");
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};

function unauthorizedResponse(request: NextRequest, reason: string): NextResponse {
  if (request.nextUrl.pathname.startsWith("/api/admin")) {
    return NextResponse.json(
      {
        error: reason,
      },
      { status: reason === "admin_auth_not_configured" ? 503 : 401 },
    );
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/admin/login";
  loginUrl.searchParams.set("reason", reason);
  loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);

  return NextResponse.redirect(loginUrl);
}
