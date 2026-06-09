import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AdminCallLogsPage from "./page";

vi.mock("@/server/twilio/listCallLogs", () => ({
  listCallLogsPayload: vi.fn().mockResolvedValue({
    business: {
      id: "purple-olive-liverpool",
      name: "Purple Olive Liverpool",
      timeZone: "Europe/London",
    },
    limit: 25,
    callLogs: [
      {
        id: "call_log_123",
        twilioCallSid: "CA123",
        accountSid: "AC123",
        fromNumber: "+447700900000",
        toNumber: "+441234567890",
        callStatus: "completed",
        direction: "inbound",
        callbackSource: "call-progress-events",
        sequenceNumber: 2,
        callDurationSeconds: 72,
        durationMinutes: 2,
        createdAt: "2026-06-09T12:00:00.000Z",
        updatedAt: "2026-06-09T12:01:00.000Z",
      },
    ],
  }),
}));

vi.mock("../bookings/LogoutButton", () => ({
  LogoutButton: () => <button type="button">Log out</button>,
}));

describe("AdminCallLogsPage", () => {
  it("renders recent call logs", async () => {
    render(await AdminCallLogsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { name: "Recent call logs" })).toBeTruthy();
    expect(screen.getByText("+447700900000")).toBeTruthy();
    expect(screen.getByText("+441234567890")).toBeTruthy();
    expect(screen.getByText("completed")).toBeTruthy();
    expect(screen.getByText("1m 12s")).toBeTruthy();
    expect(screen.getByText("CA123")).toBeTruthy();
  });
});
