import { describe, expect, it, vi } from "vitest";

import { purpleOliveBusinessProfile } from "@/lib/businessProfile";
import type {
  VoiceBookingLookup,
  VoiceBookingLookupRepository,
} from "@/server/voice/voiceBookingLookupRepository";

import { escalateVoiceCall, findVoiceBookings, getVoiceBusinessContext } from "./voiceTools";

function makeVoiceBooking(overrides: Partial<VoiceBookingLookup> = {}): VoiceBookingLookup {
  return {
    id: "booking_123",
    startsAt: new Date("2026-06-08T18:30:00.000Z"),
    businessDate: "2026-06-08",
    partySize: 4,
    status: "confirmed",
    approvalReasons: [],
    notes: null,
    createdAt: new Date("2026-06-08T12:00:00.000Z"),
    customer: {
      id: "customer_123",
      name: "Adeel",
      phoneNumber: "+447700900000",
    },
    ...overrides,
  };
}

describe("getVoiceBusinessContext", () => {
  it("returns business details, policy, and FAQs for the voice agent", () => {
    const context = getVoiceBusinessContext({
      ...purpleOliveBusinessProfile,
      phoneNumber: "+441234567890",
    });

    expect(context.business.name).toBe("Purple Olive Liverpool");
    expect(context.business.phoneNumber).toBe("+441234567890");
    expect(context.bookingPolicy.largePartyThreshold).toBe(8);
    expect(context.faqs).toContainEqual({
      question: "Is the food halal?",
      answer: "All food is halal.",
    });
  });

  it("uses null when the business phone number is not configured", () => {
    const context = getVoiceBusinessContext({
      ...purpleOliveBusinessProfile,
      phoneNumber: undefined,
    });

    expect(context.business.phoneNumber).toBeNull();
  });
});

describe("findVoiceBookings", () => {
  it("finds active bookings by verified phone number", async () => {
    const calls: Array<{
      phoneNumber: string;
      businessDate?: string;
      limit: number;
    }> = [];
    const repository: VoiceBookingLookupRepository = {
      async listActiveByPhoneNumber(input) {
        calls.push({
          phoneNumber: input.phoneNumber,
          businessDate: input.businessDate,
          limit: input.limit,
        });
        return [makeVoiceBooking()];
      },
    };

    const response = await findVoiceBookings(
      {
        phoneNumber: "+447700900000",
        businessDate: "2026-06-08",
      },
      repository,
      purpleOliveBusinessProfile,
      new Date("2026-06-08T10:00:00.000Z"),
    );

    expect(calls).toEqual([
      {
        phoneNumber: "+447700900000",
        businessDate: "2026-06-08",
        limit: 5,
      },
    ]);
    expect(response.lookup.matchCount).toBe(1);
    expect(response.lookup.maskedPhoneNumber).toBe("ending 0000");
    expect(response.lookup).not.toHaveProperty("phoneNumber");
    expect(response.bookings[0]).toMatchObject({
      bookingId: "booking_123",
      startsAt: "2026-06-08T18:30:00.000Z",
    });
    expect(response.bookings[0]).not.toHaveProperty("customer");
  });

  it("supports open-ended lookup with a custom limit", async () => {
    const calls: Array<{
      phoneNumber: string;
      businessDate?: string;
      limit: number;
    }> = [];
    const repository: VoiceBookingLookupRepository = {
      async listActiveByPhoneNumber(input) {
        calls.push({
          phoneNumber: input.phoneNumber,
          businessDate: input.businessDate,
          limit: input.limit,
        });
        return [];
      },
    };

    const response = await findVoiceBookings(
      {
        phoneNumber: "+447700900000",
        limit: 2,
      },
      repository,
      purpleOliveBusinessProfile,
      new Date("2026-06-08T10:00:00.000Z"),
    );

    expect(calls).toEqual([
      {
        phoneNumber: "+447700900000",
        businessDate: undefined,
        limit: 2,
      },
    ]);
    expect(response.lookup).toMatchObject({
      businessDate: null,
      matchCount: 0,
    });
  });
});

describe("escalateVoiceCall", () => {
  it("returns transfer details for the owner when configured", () => {
    vi.stubEnv("OWNER_PHONE_NUMBER", "+441234567890");

    expect(
      escalateVoiceCall({
        reason: "complaint",
        summary: "Customer wants to speak to the owner.",
        callerPhoneNumber: "+447700900000",
      }),
    ).toEqual({
      escalation: {
        required: true,
        reason: "complaint",
        summary: "Customer wants to speak to the owner.",
        callerPhoneNumber: "+447700900000",
        ownerPhoneNumber: "+441234567890",
        canTransfer: true,
      },
    });

    vi.unstubAllEnvs();
  });

  it("returns a non-transfer escalation when the owner number is missing", () => {
    vi.stubEnv("OWNER_PHONE_NUMBER", "");

    expect(
      escalateVoiceCall({
        reason: "unclear_request",
        summary: "The caller request was unclear.",
      }),
    ).toEqual({
      escalation: {
        required: true,
        reason: "unclear_request",
        summary: "The caller request was unclear.",
        callerPhoneNumber: null,
        ownerPhoneNumber: null,
        canTransfer: false,
      },
    });

    vi.unstubAllEnvs();
  });
});
