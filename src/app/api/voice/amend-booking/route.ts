import { z } from "zod";

import { amendVoiceBooking } from "@/server/voice/voiceTools";

import { withVoiceToolAuth } from "../_shared";

const amendVoiceBookingPayloadSchema = z.object({
  bookingId: z.string().min(1),
  verificationToken: z.string().min(20),
  startsAt: z.string().min(1),
  partySize: z.number().int().positive(),
  notes: z.string().nullable().optional(),
});

export async function POST(request: Request): Promise<Response> {
  return withVoiceToolAuth(request, async () => {
    const payload = amendVoiceBookingPayloadSchema.parse(await request.json());

    return Response.json(
      await amendVoiceBooking(payload.bookingId, payload.verificationToken, {
        startsAt: payload.startsAt,
        partySize: payload.partySize,
        notes: payload.notes,
      }),
    );
  });
}
