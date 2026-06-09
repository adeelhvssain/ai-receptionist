import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createTwilioSmsSender,
  getTwilioSmsConfigFromEnv,
  isTwilioSmsEnabled,
  TwilioSmsError,
} from "./twilioSmsClient";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("twilioSmsClient", () => {
  it("only returns config when SMS sending is explicitly enabled", () => {
    expect(
      getTwilioSmsConfigFromEnv({
        TWILIO_ACCOUNT_SID: "AC123",
        TWILIO_AUTH_TOKEN: "auth-token",
        TWILIO_FROM_NUMBER: "+15550000000",
      }),
    ).toBeNull();
    expect(
      getTwilioSmsConfigFromEnv({
        TWILIO_ACCOUNT_SID: "AC123",
        TWILIO_AUTH_TOKEN: "auth-token",
        TWILIO_FROM_NUMBER: "+15550000000",
        TWILIO_SMS_ENABLED: "true",
      }),
    ).toEqual({
      accountSid: "AC123",
      authToken: "auth-token",
      fromNumber: "+15550000000",
    });
    expect(isTwilioSmsEnabled({ TWILIO_SMS_ENABLED: "true" })).toBe(true);
  });

  it("sends a Twilio message request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        sid: "SM123",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const sender = createTwilioSmsSender({
      accountSid: "AC123",
      authToken: "auth-token",
      fromNumber: "+15550000000",
    });

    await expect(
      sender.send({
        toNumber: "+447700900000",
        body: "Hello",
      }),
    ).resolves.toEqual({
      providerMessageId: "SM123",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json",
      expect.objectContaining({
        body: new URLSearchParams({
          Body: "Hello",
          From: "+15550000000",
          To: "+447700900000",
        }),
        headers: expect.objectContaining({
          Authorization: `Basic ${Buffer.from("AC123:auth-token").toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        }),
        method: "POST",
      }),
    );
  });

  it("throws a TwilioSmsError when Twilio rejects the request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            message: "Invalid To number",
          },
          { status: 400 },
        ),
      ),
    );
    const sender = createTwilioSmsSender({
      accountSid: "AC123",
      authToken: "auth-token",
      fromNumber: "+15550000000",
    });

    await expect(
      sender.send({
        toNumber: "bad",
        body: "Hello",
      }),
    ).rejects.toThrow(TwilioSmsError);
  });
});
