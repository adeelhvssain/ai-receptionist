import manifest from "../docs/elevenlabs/tool-manifest.json";
import { describe, expect, it } from "vitest";

describe("ElevenLabs tool manifest", () => {
  it("defines unique webhook tools with authenticated API schemas", () => {
    const toolNames = manifest.tools.map((tool) => tool.tool_config.name);

    expect(new Set(toolNames).size).toBe(toolNames.length);
    expect(toolNames).toEqual([
      "get_business_context",
      "check_booking",
      "create_booking",
      "find_bookings",
      "request_booking_verification",
      "verify_booking",
      "amend_booking",
      "cancel_booking",
      "escalate_call",
    ]);

    for (const tool of manifest.tools) {
      expect(tool.tool_config.type).toBe("webhook");
      expect(tool.tool_config.api_schema.url).toMatch(/^{{APP_BASE_URL}}\/api\/voice\//);
      expect(tool.tool_config.api_schema.request_headers["X-Voice-Api-Secret"]).toEqual({
        env_var_label: "voice_api_secret",
      });
    }
  });

  it("matches the backend voice route methods and required payloads", () => {
    expect(toolByName("get_business_context").api_schema.method).toBe("GET");
    expect(toolByName("check_booking").api_schema.request_body_schema.required).toEqual([
      "customerName",
      "startsAt",
      "partySize",
      "phoneNumber",
    ]);
    expect(toolByName("create_booking").api_schema.request_body_schema.required).toEqual([
      "customerName",
      "startsAt",
      "partySize",
      "phoneNumber",
    ]);
    expect(toolByName("find_bookings").api_schema.request_body_schema.required).toEqual([
      "phoneNumber",
    ]);
    expect(
      toolByName("request_booking_verification").api_schema.request_body_schema.required,
    ).toEqual(["bookingId", "purpose"]);
    expect(toolByName("verify_booking").api_schema.request_body_schema.required).toEqual([
      "challengeId",
      "code",
    ]);
    expect(toolByName("amend_booking").api_schema.request_body_schema.required).toEqual([
      "bookingId",
      "verificationToken",
      "startsAt",
      "partySize",
    ]);
    expect(toolByName("cancel_booking").api_schema.request_body_schema.required).toEqual([
      "bookingId",
      "verificationToken",
    ]);
    expect(toolByName("escalate_call").api_schema.request_body_schema.required).toEqual([
      "reason",
      "summary",
    ]);
  });
});

function toolByName(name: string) {
  const tool = manifest.tools.find((candidate) => candidate.tool_config.name === name);

  if (!tool) {
    throw new Error(`Missing tool ${name}`);
  }

  return tool.tool_config;
}
