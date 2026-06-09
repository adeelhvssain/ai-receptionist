export type RateLimitScope = "publicBookings" | "voiceTools" | "twilioCallbacks";

export type RateLimitPolicy = {
  limit: number;
  windowSeconds: number;
};

export type RateLimitPolicies = Record<RateLimitScope, RateLimitPolicy>;

export type RateLimitConfig = {
  enabled: boolean;
  policies: RateLimitPolicies;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
};

type RateLimitBucket = {
  count: number;
  resetAtMs: number;
};

type RateLimitEnv = Record<string, string | undefined>;

const defaultRateLimitConfig: RateLimitConfig = {
  enabled: true,
  policies: {
    publicBookings: {
      limit: 20,
      windowSeconds: 60,
    },
    voiceTools: {
      limit: 120,
      windowSeconds: 60,
    },
    twilioCallbacks: {
      limit: 180,
      windowSeconds: 60,
    },
  },
};

const buckets = new Map<string, RateLimitBucket>();

export function getRateLimitConfigFromEnv(env: RateLimitEnv = process.env): RateLimitConfig {
  return {
    enabled: env.RATE_LIMIT_ENABLED !== "false",
    policies: {
      publicBookings: {
        limit: readPositiveIntegerEnv(
          env.RATE_LIMIT_PUBLIC_BOOKINGS_LIMIT,
          defaultRateLimitConfig.policies.publicBookings.limit,
        ),
        windowSeconds: readPositiveIntegerEnv(
          env.RATE_LIMIT_PUBLIC_BOOKINGS_WINDOW_SECONDS,
          defaultRateLimitConfig.policies.publicBookings.windowSeconds,
        ),
      },
      voiceTools: {
        limit: readPositiveIntegerEnv(
          env.RATE_LIMIT_VOICE_TOOLS_LIMIT,
          defaultRateLimitConfig.policies.voiceTools.limit,
        ),
        windowSeconds: readPositiveIntegerEnv(
          env.RATE_LIMIT_VOICE_TOOLS_WINDOW_SECONDS,
          defaultRateLimitConfig.policies.voiceTools.windowSeconds,
        ),
      },
      twilioCallbacks: {
        limit: readPositiveIntegerEnv(
          env.RATE_LIMIT_TWILIO_CALLBACKS_LIMIT,
          defaultRateLimitConfig.policies.twilioCallbacks.limit,
        ),
        windowSeconds: readPositiveIntegerEnv(
          env.RATE_LIMIT_TWILIO_CALLBACKS_WINDOW_SECONDS,
          defaultRateLimitConfig.policies.twilioCallbacks.windowSeconds,
        ),
      },
    },
  };
}

export function rateLimitRequest(
  request: Request,
  scope: RateLimitScope,
  config: RateLimitConfig = getRateLimitConfigFromEnv(),
  now: Date = new Date(),
): Response | null {
  if (!config.enabled) {
    return null;
  }

  const identifier = `${scope}:${getClientIdentifier(request)}`;
  const result = consumeRateLimit({
    identifier,
    policy: config.policies[scope],
    now,
  });

  if (result.allowed) {
    return null;
  }

  return rateLimitResponse(result);
}

export function consumeRateLimit(input: {
  identifier: string;
  policy: RateLimitPolicy;
  now?: Date;
}): RateLimitResult {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const windowMs = input.policy.windowSeconds * 1000;
  const existingBucket = buckets.get(input.identifier);
  const bucket =
    !existingBucket || existingBucket.resetAtMs <= nowMs
      ? {
          count: 0,
          resetAtMs: nowMs + windowMs,
        }
      : existingBucket;
  bucket.count += 1;
  buckets.set(input.identifier, bucket);

  const remaining = Math.max(input.policy.limit - bucket.count, 0);
  const retryAfterSeconds = Math.max(Math.ceil((bucket.resetAtMs - nowMs) / 1000), 1);

  return {
    allowed: bucket.count <= input.policy.limit,
    limit: input.policy.limit,
    remaining,
    resetAt: new Date(bucket.resetAtMs),
    retryAfterSeconds,
  };
}

export function rateLimitResponse(result: RateLimitResult): Response {
  return Response.json(
    {
      error: "rate_limited",
      message: "Too many requests. Please try again later.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt.getTime() / 1000)),
      },
    },
  );
}

export function resetRateLimitBucketsForTests(): void {
  buckets.clear();
}

function getClientIdentifier(request: Request): string {
  return (
    firstForwardedIp(request.headers.get("x-forwarded-for")) ??
    request.headers.get("x-real-ip") ??
    request.headers.get("cf-connecting-ip") ??
    "unknown"
  );
}

function firstForwardedIp(value: string | null): string | null {
  const firstValue = value?.split(",")[0]?.trim();

  return firstValue || null;
}

function readPositiveIntegerEnv(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsedValue = Number(value);

  if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
    return fallback;
  }

  return parsedValue;
}
