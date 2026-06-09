type VoiceRuntimeEnv = Record<string, string | undefined>;

export function getOwnerPhoneNumberFromEnv(env: VoiceRuntimeEnv = process.env): string | null {
  return env.OWNER_PHONE_NUMBER || null;
}
