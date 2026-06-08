import { z } from "zod";

import { evaluateBookingRequest } from "@/lib/bookingRules";
import type { BusinessProfile } from "@/lib/businessProfile";
import { getBusinessProfileFromEnv } from "@/server/businessProfile";

const evaluateBookingPayloadSchema = z.object({
  customerName: z.string().min(1),
  startsAt: z.string().min(1),
  partySize: z.number().int().positive(),
  phoneNumber: z.string().min(1),
});

export type EvaluateBookingResponse = {
  business: {
    id: string;
    name: string;
    timeZone: string;
  };
  booking: {
    decision: string;
    reasons: string[];
    tableDurationMinutes: number;
  };
};

export function evaluateBookingPayload(
  payload: unknown,
  businessProfile: BusinessProfile = getBusinessProfileFromEnv(),
): EvaluateBookingResponse {
  const parsedPayload = evaluateBookingPayloadSchema.parse(payload);
  const startsAt = new Date(parsedPayload.startsAt);

  if (Number.isNaN(startsAt.getTime())) {
    throw new Error("startsAt must be a valid date-time");
  }

  const evaluation = evaluateBookingRequest(
    {
      customerName: parsedPayload.customerName,
      startsAt,
      partySize: parsedPayload.partySize,
      phoneNumber: parsedPayload.phoneNumber,
    },
    businessProfile.bookingPolicy,
  );

  return {
    business: {
      id: businessProfile.id,
      name: businessProfile.name,
      timeZone: businessProfile.bookingPolicy.timeZone,
    },
    booking: {
      decision: evaluation.decision,
      reasons: evaluation.reasons,
      tableDurationMinutes: businessProfile.bookingPolicy.tableDurationMinutes,
    },
  };
}
