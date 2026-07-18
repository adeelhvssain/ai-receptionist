import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, describe, expect, it } from "vitest";

type ScriptResult = {
  code: number | null;
  stderr: string;
  stdout: string;
};

type RecordedRequest = {
  body: unknown;
  method: string;
  path: string;
  apiKey: string | undefined;
};

type ScriptEnvironment = Record<string, string | undefined>;

const activeServers: ReturnType<typeof createServer>[] = [];

afterEach(async () => {
  await Promise.all(
    activeServers.splice(0).map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  );
});

describe("configure-elevenlabs-phone script", () => {
  it("passes when the Twilio number is assigned to the expected agent", async () => {
    const requests: RecordedRequest[] = [];
    const apiBaseUrl = await startApiServer(requests, async (_request, response) => {
      respondJson(response, 200, [readyPhoneNumber()]);
    });

    const result = await runScript(["--check"], apiEnvironment(apiBaseUrl));

    expect(result.code).toBe(0);
    expect(result.stdout).toContain("PASS Twilio number ending 0000");
    expect(result.stdout).not.toContain("+447700900000");
    expect(requests).toEqual([
      {
        body: null,
        method: "GET",
        path: "/v1/convai/phone-numbers?provider=twilio",
        apiKey: "elevenlabs-key",
      },
    ]);
  });

  it("imports and assigns a missing Twilio number only in apply mode", async () => {
    const requests: RecordedRequest[] = [];
    const apiBaseUrl = await startApiServer(requests, async (request, response) => {
      if (request.method === "GET") {
        respondJson(response, 200, []);
        return;
      }

      if (request.method === "POST") {
        respondJson(response, 200, { phone_number_id: "phone_123" });
        return;
      }

      respondJson(response, 200, readyPhoneNumber());
    });

    const result = await runScript(["--apply"], {
      ...apiEnvironment(apiBaseUrl),
      TWILIO_ACCOUNT_SID: "AC123",
      TWILIO_AUTH_TOKEN: "twilio-token",
    });

    expect(result.code).toBe(0);
    expect(requests.map(({ method, path }) => ({ method, path }))).toEqual([
      { method: "GET", path: "/v1/convai/phone-numbers?provider=twilio" },
      { method: "POST", path: "/v1/convai/phone-numbers" },
      { method: "PATCH", path: "/v1/convai/phone-numbers/phone_123" },
    ]);
    expect(requests[1]?.body).toEqual({
      provider: "twilio",
      label: "Purple Olive Reception",
      phone_number: "+447700900000",
      sid: "AC123",
      token: "twilio-token",
    });
    expect(requests[2]?.body).toEqual({
      agent_id: "agent_123",
      environment: "production",
      label: "Purple Olive Reception",
    });
    expect(result.stdout).not.toContain("twilio-token");
  });

  it("fails read-only checks when the number is assigned to another agent", async () => {
    const requests: RecordedRequest[] = [];
    const apiBaseUrl = await startApiServer(requests, async (_request, response) => {
      respondJson(response, 200, [
        readyPhoneNumber({
          assigned_agent: { agent_id: "other_agent", environment: "production" },
        }),
      ]);
    });

    const result = await runScript(["--check"], apiEnvironment(apiBaseUrl));

    expect(result.code).toBe(1);
    expect(result.stderr).toContain("is not assigned to ELEVENLABS_AGENT_ID");
  });

  it("requires Twilio credentials before apply mode makes a request", async () => {
    const result = await runScript(["--apply"], {
      ELEVENLABS_API_KEY: "elevenlabs-key",
      ELEVENLABS_AGENT_ID: "agent_123",
      TWILIO_VOICE_NUMBER: "+447700900000",
    });

    expect(result.code).toBe(1);
    expect(result.stderr).toContain("TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN");
  });
});

function apiEnvironment(apiBaseUrl: string): ScriptEnvironment {
  return {
    ELEVENLABS_API_BASE_URL: apiBaseUrl,
    ELEVENLABS_API_KEY: "elevenlabs-key",
    ELEVENLABS_AGENT_ID: "agent_123",
    ELEVENLABS_ENVIRONMENT: "production",
    ELEVENLABS_PHONE_LABEL: "Purple Olive Reception",
    TWILIO_VOICE_NUMBER: "+447700900000",
  };
}

function readyPhoneNumber(overrides: Record<string, unknown> = {}) {
  return {
    provider: "twilio",
    label: "Purple Olive Reception",
    phone_number: "+447700900000",
    phone_number_id: "phone_123",
    assigned_agent: {
      agent_id: "agent_123",
      environment: "production",
    },
    ...overrides,
  };
}

async function startApiServer(
  requests: RecordedRequest[],
  handler: (request: IncomingMessage, response: ServerResponse) => Promise<void>,
): Promise<string> {
  const server = createServer(async (request, response) => {
    const bodyText = await readRequestBody(request);
    requests.push({
      body: bodyText ? JSON.parse(bodyText) : null,
      method: request.method ?? "GET",
      path: request.url ?? "/",
      apiKey: request.headers["xi-api-key"] as string | undefined,
    });
    await handler(request, response);
  });
  activeServers.push(server);

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

function readRequestBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function respondJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(payload));
}

function runScript(args: string[], env: ScriptEnvironment): Promise<ScriptResult> {
  return new Promise((resolve, reject) => {
    const child = spawn("node", ["scripts/configure-elevenlabs-phone.mjs", ...args], {
      cwd: process.cwd(),
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "test",
        ...env,
      },
    });
    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stderr, stdout }));
  });
}
