import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { listBookingsPayload } from "@/server/bookings/listBookings";

import { GET } from "./route";

vi.mock("@/server/bookings/listBookings", () => ({
  listBookingsPayload: vi.fn(),
}));

const mockedListBookingsPayload = vi.mocked(listBookingsPayload);

describe("GET /api/admin/bookings", () => {
  it("lists bookings for the requested date", async () => {
    mockedListBookingsPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      date: "2026-06-08",
      bookings: [],
    });

    const response = await GET(new Request("http://localhost/api/admin/bookings?date=2026-06-08"));

    expect(mockedListBookingsPayload).toHaveBeenCalledWith({ date: "2026-06-08" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      date: "2026-06-08",
      bookings: [],
    });
  });

  it("returns validation issues for invalid dates", async () => {
    mockedListBookingsPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await GET(new Request("http://localhost/api/admin/bookings?date=bad-date"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });
});
