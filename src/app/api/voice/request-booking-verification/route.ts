import { requestVoiceBookingVerification } from "@/server/voice/voiceTools";

import { withVoiceToolAuth } from "../_shared";

export async function POST(request: Request): Promise<Response> {
  return withVoiceToolAuth(request, async () => {
    const payload: unknown = await request.json();
    return Response.json(await requestVoiceBookingVerification(payload));
  });
}
