import { ZodError } from "zod";

import { listAdminAuditLogsPayload } from "@/server/adminAudit/listAdminAuditLogs";

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);

    return Response.json(
      await listAdminAuditLogsPayload({
        limit: url.searchParams.get("limit") ?? undefined,
      }),
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: "invalid_request",
          issues: error.issues,
        },
        { status: 400 },
      );
    }

    throw error;
  }
}
