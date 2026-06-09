import { ZodError } from "zod";

import { listCallLogsPayload } from "@/server/twilio/listCallLogs";

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);

    return Response.json(
      await listCallLogsPayload({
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
