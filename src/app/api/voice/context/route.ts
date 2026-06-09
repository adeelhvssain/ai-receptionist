import { getVoiceBusinessContext } from "@/server/voice/voiceTools";

import { withVoiceToolAuth } from "../_shared";

export async function GET(request: Request): Promise<Response> {
  return withVoiceToolAuth(request, () => Response.json(getVoiceBusinessContext()));
}
