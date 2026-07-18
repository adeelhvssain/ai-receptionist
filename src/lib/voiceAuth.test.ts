import { describe, expect, it } from "vitest";

import { getVoiceAuthConfigFromEnv, isVoiceToolRequestAuthorized } from "./voiceAuth";

describe("getVoiceAuthConfigFromEnv", () => {
  it("returns null when the voice API secret is missing", () => {
    expect(getVoiceAuthConfigFromEnv({})).toBeNull();
  });

  it("returns configured voice auth", () => {
    expect(getVoiceAuthConfigFromEnv({ VOICE_API_SECRET: "secret" })).toEqual({
      apiSecret: "secret",
    });
  });
});

describe("isVoiceToolRequestAuthorized", () => {
  it("accepts matching bearer tokens", () => {
    const request = new Request("http://localhost/api/voice/context", {
      headers: {
        authorization: "Bearer secret",
      },
    });

    expect(isVoiceToolRequestAuthorized(request, { apiSecret: "secret" })).toBe(true);
  });

  it("accepts matching voice secret headers", () => {
    const request = new Request("http://localhost/api/voice/context", {
      headers: {
        "x-voice-api-secret": "secret",
      },
    });

    expect(isVoiceToolRequestAuthorized(request, { apiSecret: "secret" })).toBe(true);
  });

  it("rejects missing or incorrect voice secrets", () => {
    expect(
      isVoiceToolRequestAuthorized(new Request("http://localhost/api/voice/context"), {
        apiSecret: "secret",
      }),
    ).toBe(false);
    expect(
      isVoiceToolRequestAuthorized(
        new Request("http://localhost/api/voice/context", {
          headers: {
            authorization: "Bearer wrong",
          },
        }),
        { apiSecret: "secret" },
      ),
    ).toBe(false);
    expect(
      isVoiceToolRequestAuthorized(
        new Request("http://localhost/api/voice/context", {
          headers: {
            "x-voice-api-secret": "wrong",
          },
        }),
        { apiSecret: "secret" },
      ),
    ).toBe(false);
  });
});
