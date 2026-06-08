const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export const adminSessionCookieName = "purple_olive_admin_session";
export const adminSessionMaxAgeSeconds = 60 * 60 * 8;

export type AdminAuthConfig = {
  username: string;
  password: string;
  secret: string;
};

type AdminSessionPayload = {
  sub: string;
  iat: number;
  exp: number;
};

type AdminAuthEnv = Record<string, string | undefined>;

export function getAdminAuthConfigFromEnv(env: AdminAuthEnv = process.env): AdminAuthConfig | null {
  const username = env.ADMIN_USERNAME?.trim();
  const password = env.ADMIN_PASSWORD;
  const secret = env.ADMIN_AUTH_SECRET;

  if (!username || !password || !secret) {
    return null;
  }

  return {
    username,
    password,
    secret,
  };
}

export async function createAdminSessionToken(
  config: AdminAuthConfig,
  now: Date = new Date(),
): Promise<string> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const payload: AdminSessionPayload = {
    sub: config.username,
    iat: issuedAt,
    exp: issuedAt + adminSessionMaxAgeSeconds,
  };
  const encodedPayload = encodeBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signature = await sign(encodedPayload, config.secret);

  return `${encodedPayload}.${signature}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined,
  config: AdminAuthConfig,
  now: Date = new Date(),
): Promise<boolean> {
  if (!token) {
    return false;
  }

  const [encodedPayload, signature, unexpectedPart] = token.split(".");

  if (!encodedPayload || !signature || unexpectedPart) {
    return false;
  }

  const expectedSignature = await sign(encodedPayload, config.secret);

  if (!constantTimeEqual(signature, expectedSignature)) {
    return false;
  }

  const payload = parsePayload(encodedPayload);

  if (!payload || payload.sub !== config.username) {
    return false;
  }

  return payload.exp > Math.floor(now.getTime() / 1000);
}

export function validateAdminCredentials(
  input: { username: string; password: string },
  config: AdminAuthConfig,
): boolean {
  return input.username === config.username && input.password === config.password;
}

async function sign(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, textEncoder.encode(value));

  return encodeBase64Url(new Uint8Array(signature));
}

function parsePayload(encodedPayload: string): AdminSessionPayload | null {
  try {
    const payload = JSON.parse(
      textDecoder.decode(decodeBase64Url(encodedPayload)),
    ) as Partial<AdminSessionPayload>;

    if (
      typeof payload.sub !== "string" ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const paddedBase64 = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  const binary = atob(paddedBase64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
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
