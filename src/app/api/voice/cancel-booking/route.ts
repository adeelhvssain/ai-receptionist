import { z } from "zod";

import { cancelVoiceBooking } from "@/server/voice/voiceTools";

import { withVoiceToolAuth } from "../_shared";

const cancelVoiceBookingPayloadSchema = z.object({
  bookingId: z.string().min(1),
  verificationToken: z.string().min(20),
});

export async function POST(request: Request): Promise<Response> {
  return withVoiceToolAuth(request, async () => {
    const payload = cancelVoiceBookingPayloadSchema.parse(await request.json());

    return Response.json(await cancelVoiceBooking(payload.bookingId, payload.verificationToken));
  });
}
