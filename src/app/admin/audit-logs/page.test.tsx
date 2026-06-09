import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listAdminAuditLogsPayload } from "@/server/adminAudit/listAdminAuditLogs";

import AdminAuditLogsPage from "./page";

vi.mock("@/server/adminAudit/listAdminAuditLogs", () => ({
  listAdminAuditLogsPayload: vi.fn(),
}));

vi.mock("../bookings/LogoutButton", () => ({
  LogoutButton: () => <button type="button">Log out</button>,
}));

const mockedListAdminAuditLogsPayload = vi.mocked(listAdminAuditLogsPayload);

beforeEach(() => {
  vi.clearAllMocks();
  mockedListAdminAuditLogsPayload.mockResolvedValue({
    business: {
      id: "purple-olive-liverpool",
      name: "Purple Olive Liverpool",
      timeZone: "Europe/London",
    },
    limit: 25,
    auditLogs: [
      {
        id: "audit_log_123",
        actor: "admin",
        action: "booking_amended",
        entityType: "booking",
        entityId: "booking_123",
        ipAddress: "203.0.113.10",
        userAgent: "Vitest",
        metadata: {
          status: "confirmed",
        },
        createdAt: "2026-06-09T12:00:00.000Z",
      },
    ],
  });
});

describe("AdminAuditLogsPage", () => {
  it("renders recent audit logs", async () => {
    render(await AdminAuditLogsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { name: "Admin audit logs" })).toBeTruthy();
    expect(screen.getByText("admin")).toBeTruthy();
    expect(screen.getByText("booking amended")).toBeTruthy();
    expect(screen.getByText("booking_123")).toBeTruthy();
    expect(screen.getByText("203.0.113.10")).toBeTruthy();
    expect(screen.getByText(JSON.stringify({ status: "confirmed" }))).toBeTruthy();
  });

  it("renders an empty state", async () => {
    mockedListAdminAuditLogsPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      limit: 25,
      auditLogs: [],
    });

    render(await AdminAuditLogsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByText("No admin audit logs yet.")).toBeTruthy();
  });

  it("renders fallback values for sparse logs", async () => {
    mockedListAdminAuditLogsPayload.mockResolvedValueOnce({
      business: {
        id: "purple-olive-liverpool",
        name: "Purple Olive Liverpool",
        timeZone: "Europe/London",
      },
      limit: 25,
      auditLogs: [
        {
          id: "audit_log_456",
          actor: "admin",
          action: "booking_created",
          entityType: null,
          entityId: null,
          ipAddress: null,
          userAgent: null,
          metadata: null,
          createdAt: "2026-06-09T12:00:00.000Z",
        },
      ],
    });

    render(await AdminAuditLogsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByText("booking created")).toBeTruthy();
    expect(screen.getByText("Unknown")).toBeTruthy();
    expect(screen.getAllByText("—")).toHaveLength(2);
  });
});
