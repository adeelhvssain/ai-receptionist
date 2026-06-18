import fs from "node:fs";
import path from "node:path";

const appBaseUrl = process.env.APP_BASE_URL ?? process.env.DEPLOYMENT_URL;
const outputPath = process.env.ELEVENLABS_TOOLS_OUTPUT;
const manifestPath = path.join(process.cwd(), "docs", "elevenlabs", "tool-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

if (!appBaseUrl) {
  console.error("Missing APP_BASE_URL. Example: APP_BASE_URL=https://example.vercel.app");
  process.exit(1);
}

const normalizedBaseUrl = normalizeBaseUrl(appBaseUrl);
const renderedManifest = replacePlaceholders(manifest, {
  [`{{${manifest.baseUrlVariable}}}`]: normalizedBaseUrl,
});

validateRenderedManifest(renderedManifest, normalizedBaseUrl);

const output = `${JSON.stringify(renderedManifest, null, 2)}\n`;

if (outputPath) {
  fs.writeFileSync(outputPath, output);
  console.log(`Rendered ${renderedManifest.tools.length} ElevenLabs tools to ${outputPath}`);
} else {
  process.stdout.write(output);
}

function normalizeBaseUrl(rawBaseUrl) {
  let parsedUrl;

  try {
    parsedUrl = new URL(rawBaseUrl);
  } catch {
    console.error("APP_BASE_URL must be a valid HTTPS URL.");
    process.exit(1);
  }

  if (parsedUrl.protocol !== "https:") {
    console.error("APP_BASE_URL must use HTTPS for ElevenLabs webhook tools.");
    process.exit(1);
  }

  parsedUrl.pathname = parsedUrl.pathname.replace(/\/+$/, "");
  parsedUrl.search = "";
  parsedUrl.hash = "";

  return parsedUrl.toString().replace(/\/$/, "");
}

function replacePlaceholders(value, replacements) {
  if (typeof value === "string") {
    return Object.entries(replacements).reduce(
      (currentValue, [placeholder, replacement]) =>
        currentValue.replaceAll(placeholder, replacement),
      value,
    );
  }

  if (Array.isArray(value)) {
    return value.map((item) => replacePlaceholders(item, replacements));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, childValue]) => [
        key,
        replacePlaceholders(childValue, replacements),
      ]),
    );
  }

  return value;
}

function validateRenderedManifest(renderedManifest, normalizedBaseUrl) {
  const toolNames = new Set();

  for (const tool of renderedManifest.tools ?? []) {
    const toolConfig = tool.tool_config;

    if (!toolConfig?.name) {
      throw new Error("Every ElevenLabs tool must have a name.");
    }

    if (toolNames.has(toolConfig.name)) {
      throw new Error(`Duplicate ElevenLabs tool name: ${toolConfig.name}`);
    }

    toolNames.add(toolConfig.name);

    const apiSchema = toolConfig.api_schema;
    const url = apiSchema?.url;

    if (typeof url !== "string" || !url.startsWith(`${normalizedBaseUrl}/api/voice/`)) {
      throw new Error(`Invalid webhook URL for ${toolConfig.name}: ${url}`);
    }

    if (url.includes("{{")) {
      throw new Error(`Unresolved placeholder in URL for ${toolConfig.name}: ${url}`);
    }

    if (apiSchema.request_headers?.Authorization !== "Bearer {{system__env_voice_api_secret}}") {
      throw new Error(`Missing ElevenLabs system environment bearer auth for ${toolConfig.name}.`);
    }
  }

  if (toolNames.size === 0) {
    throw new Error("No ElevenLabs tools found.");
  }
}
