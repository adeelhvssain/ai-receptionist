import { describe, expect, it } from "vitest";

import type { PersistSmsMessageInput, SmsRepository } from "@/server/notifications/smsRepository";

import { buildBookingSmsBody, queueBookingSms, type BookingSmsInput } from "./bookingSms";

const baseInput: BookingSmsInput = {
  purpose: "booking_confirmed",
  business: {
    id: "purple-olive-liverpool",
    name: "Purple Olive Liverpool",
    timeZone: "Europe/London",
  },
  booking: {
    id: "booking_123",
    startsAt: new Date("2026-06-08T17:30:00.000Z"),
    partySize: 4,
  },
  customer: {
    id: "customer_123",
    phoneNumber: "+447700900000",
  },
};

describe("buildBookingSmsBody", () => {
  it("builds a confirmed booking message", () => {
    expect(buildBookingSmsBody(baseInput)).toBe(
      "Your table at Purple Olive Liverpool is confirmed for 8 Jun 2026, 18:30 for 4.",
    );
  });

  it("builds a pending approval message", () => {
    expect(buildBookingSmsBody({ ...baseInput, purpose: "booking_pending_approval" })).toBe(
      "Thanks for your booking request at Purple Olive Liverpool for 8 Jun 2026, 18:30 for 4. We’ll confirm shortly.",
    );
  });

  it("builds an amended booking message", () => {
    expect(buildBookingSmsBody({ ...baseInput, purpose: "booking_amended" })).toBe(
      "Your Purple Olive Liverpool booking has been updated to 8 Jun 2026, 18:30 for 4.",
    );
  });
});

describe("queueBookingSms", () => {
  it("persists a queued SMS message", async () => {
    const createdInputs: PersistSmsMessageInput[] = [];
    const repository: SmsRepository = {
      async create(input) {
        createdInputs.push(input);

        return {
          id: "sms_123",
          businessId: input.businessId,
          bookingId: input.bookingId ?? null,
          customerId: input.customerId ?? null,
          toNumber: input.toNumber,
          body: input.body,
          purpose: input.purpose,
          status: input.status ?? "queued",
          providerMessageId: null,
          errorMessage: null,
          createdAt: new Date("2026-06-08T12:00:00.000Z"),
        };
      },
      async listQueued() {
        throw new Error("listQueued is not used in booking SMS tests");
      },
      async markSent() {
        throw new Error("markSent is not used in booking SMS tests");
      },
      async markFailed() {
        throw new Error("markFailed is not used in booking SMS tests");
      },
    };

    await queueBookingSms(baseInput, repository);

    expect(createdInputs).toEqual([
      {
        businessId: "purple-olive-liverpool",
        bookingId: "booking_123",
        customerId: "customer_123",
        toNumber: "+447700900000",
        body: "Your table at Purple Olive Liverpool is confirmed for 8 Jun 2026, 18:30 for 4.",
        purpose: "booking_confirmed",
        status: "queued",
      },
    ]);
  });
});
