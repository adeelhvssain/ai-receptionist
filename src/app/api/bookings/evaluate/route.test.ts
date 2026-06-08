import { describe, expect, it } from "vitest";

import { bookingDecisions } from "@/lib/bookingRules";

import { POST } from "./route";

describe("POST /api/bookings/evaluate", () => {
  it("evaluates a valid booking request", async () => {
    const response = await POST(
      new Request("http://localhost/api/bookings/evaluate", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Adeel",
          startsAt: "2026-06-08T18:00:00+01:00",
          partySize: 2,
          phoneNumber: "+447700900000",
        }),
      }),
    );

    await expect(response.json()).resolves.toMatchObject({
      business: {
        id: "purple-olive-liverpool",
      },
      booking: {
        decision: bookingDecisions.autoConfirm,
        reasons: [],
      },
    });
  });

  it("returns bad request for invalid payloads", async () => {
    const response = await POST(
      new Request("http://localhost/api/bookings/evaluate", {
        method: "POST",
        body: JSON.stringify({
          customerName: "",
        }),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
  });
});
