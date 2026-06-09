type TwilioSmsEnv = Record<string, string | undefined>;

export type TwilioSmsConfig = {
  accountSid: string;
  authToken: string;
  fromNumber: string;
};

export type SendSmsInput = {
  toNumber: string;
  body: string;
};

export type SendSmsResult = {
  providerMessageId: string;
};

export type SmsSender = {
  send(input: SendSmsInput): Promise<SendSmsResult>;
};

export class TwilioSmsError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TwilioSmsError";
  }
}

export function isTwilioSmsEnabled(env: TwilioSmsEnv = process.env): boolean {
  return env.TWILIO_SMS_ENABLED === "true";
}

export function getTwilioSmsConfigFromEnv(env: TwilioSmsEnv = process.env): TwilioSmsConfig | null {
  if (!isTwilioSmsEnabled(env)) {
    return null;
  }

  const accountSid = env.TWILIO_ACCOUNT_SID;
  const authToken = env.TWILIO_AUTH_TOKEN;
  const fromNumber = env.TWILIO_FROM_NUMBER;

  if (!accountSid || !authToken || !fromNumber) {
    return null;
  }

  return {
    accountSid,
    authToken,
    fromNumber,
  };
}

export function createTwilioSmsSender(config: TwilioSmsConfig): SmsSender {
  return {
    async send(input) {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
        {
          body: new URLSearchParams({
            Body: input.body,
            From: config.fromNumber,
            To: input.toNumber,
          }),
          headers: {
            Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          method: "POST",
        },
      );

      const payload = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        throw new TwilioSmsError(errorMessageFromPayload(payload), response.status);
      }

      const providerMessageId = sidFromPayload(payload);

      if (!providerMessageId) {
        throw new TwilioSmsError("Twilio response did not include a message SID", response.status);
      }

      return {
        providerMessageId,
      };
    },
  };
}

function sidFromPayload(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "sid" in payload &&
    typeof payload.sid === "string"
  ) {
    return payload.sid;
  }

  return null;
}

function errorMessageFromPayload(payload: unknown): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return "Twilio SMS request failed";
}
