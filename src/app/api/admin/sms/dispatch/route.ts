import { z, ZodError } from "zod";

import { dispatchQueuedSms } from "@/server/notifications/dispatchQueuedSms";

const dispatchQueuedSmsPayloadSchema = z.object({
  limit: z.number().int().positive().max(50).optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const payload = dispatchQueuedSmsPayloadSchema.parse(await request.json().catch(() => ({})));

    return Response.json(await dispatchQueuedSms(payload));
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
