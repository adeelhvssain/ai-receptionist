import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { exportBookingsCsvPayload } from "@/server/bookings/exportBookings";

import { GET } from "./route";

vi.mock("@/server/bookings/exportBookings", () => ({
  exportBookingsCsvPayload: vi.fn(),
}));

const mockedExportBookingsCsvPayload = vi.mocked(exportBookingsCsvPayload);

describe("GET /api/admin/bookings/export", () => {
  it("downloads bookings as CSV for the requested date", async () => {
    mockedExportBookingsCsvPayload.mockResolvedValueOnce({
      filename: "purple-olive-liverpool-bookings-2026-06-08.csv",
      csv: "Time,Name\n18:00,Adeel",
    });

    const response = await GET(
      new Request("http://localhost/api/admin/bookings/export?date=2026-06-08"),
    );

    expect(mockedExportBookingsCsvPayload).toHaveBeenCalledWith({
      date: "2026-06-08",
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="purple-olive-liverpool-bookings-2026-06-08.csv"',
    );
    await expect(response.text()).resolves.toBe("Time,Name\n18:00,Adeel");
  });

  it("returns validation issues for invalid dates", async () => {
    mockedExportBookingsCsvPayload.mockRejectedValueOnce(new ZodError([]));

    const response = await GET(
      new Request("http://localhost/api/admin/bookings/export?date=bad-date"),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
      issues: [],
    });
  });
});
