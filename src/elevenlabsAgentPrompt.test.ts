import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const prompt = readFileSync(join(process.cwd(), "docs/elevenlabs/agent-system-prompt.md"), "utf8");

describe("ElevenLabs agent system prompt", () => {
  it("uses caller ID as unverified convenience data", () => {
    expect(prompt).toContain("{{system__caller_id}}");
    expect(prompt).toContain("Caller ID is a convenience, not proof of identity");
    expect(prompt).toContain("Never bypass SMS verification");
  });

  it("requires the real transfer system tool without exposing sensitive values", () => {
    expect(prompt).toContain("transfer_to_number");
    expect(prompt).toContain("Never read the owner's transfer number aloud");
    expect(prompt).toContain("Never read internal booking IDs");
  });
});
