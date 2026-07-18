import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("render-elevenlabs-tools script", () => {
  it("renders production webhook URLs while preserving secret auth placeholders", () => {
    const output = execFileSync("node", ["scripts/render-elevenlabs-tools.mjs"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        APP_BASE_URL: "https://purple-olive-ai-receptionist.vercel.app/",
      },
      encoding: "utf8",
    });
    const manifest = JSON.parse(output);

    expect(manifest.tools).toHaveLength(7);
    expect(manifest.tools[0].tool_config.api_schema.url).toBe(
      "https://purple-olive-ai-receptionist.vercel.app/api/voice/context",
    );

    for (const tool of manifest.tools) {
      expect(tool.tool_config.api_schema.url).not.toContain("{{APP_BASE_URL}}");
      expect(tool.tool_config.api_schema.request_headers["X-Voice-Api-Secret"]).toEqual({
        env_var_label: "voice_api_secret",
      });
    }
  });

  it("writes rendered tools to a file when requested", () => {
    const outputPath = join(mkdtempSync(join(tmpdir(), "elevenlabs-tools-")), "tools.json");

    const stdout = execFileSync("node", ["scripts/render-elevenlabs-tools.mjs"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        APP_BASE_URL: "https://purple-olive-ai-receptionist.vercel.app",
        ELEVENLABS_TOOLS_OUTPUT: outputPath,
      },
      encoding: "utf8",
    });

    expect(stdout).toContain(`Rendered 7 ElevenLabs tools to ${outputPath}`);
    expect(JSON.parse(readFileSync(outputPath, "utf8")).tools).toHaveLength(7);
  });

  it("rejects non-HTTPS base URLs", () => {
    const result = spawnSync("node", ["scripts/render-elevenlabs-tools.mjs"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        APP_BASE_URL: "http://localhost:3000",
      },
      encoding: "utf8",
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("APP_BASE_URL must use HTTPS");
  });
});
