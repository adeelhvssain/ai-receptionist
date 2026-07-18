type VoiceAuthEnv = Record<string, string | undefined>;

export type VoiceAuthConfig = {
  apiSecret: string;
};

export function getVoiceAuthConfigFromEnv(env: VoiceAuthEnv = process.env): VoiceAuthConfig | null {
  const apiSecret = env.VOICE_API_SECRET;

  if (!apiSecret) {
    return null;
  }

  return {
    apiSecret,
  };
}

export function isVoiceToolRequestAuthorized(request: Request, config: VoiceAuthConfig): boolean {
  const authorizationHeader = request.headers.get("authorization");
  const voiceSecretHeader = request.headers.get("x-voice-api-secret");
  const bearerPrefix = "Bearer ";

  if (voiceSecretHeader && constantTimeEqual(voiceSecretHeader, config.apiSecret)) {
    return true;
  }

  if (authorizationHeader?.startsWith(bearerPrefix)) {
    return constantTimeEqual(authorizationHeader.slice(bearerPrefix.length), config.apiSecret);
  }

  return false;
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return difference === 0;
}
