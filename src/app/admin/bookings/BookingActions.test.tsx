import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BookingActions } from "./BookingActions";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("BookingActions", () => {
  it("renders no action for bookings that are already closed", () => {
    renderActions({ status: "cancelled" });

    expect(screen.getByText("No action")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("approves a pending booking and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    renderActions({ status: "pending_approval" });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/bookings/booking_123/approve", {
        method: "POST",
      });
      expect(refresh).toHaveBeenCalledOnce();
    });
  });

  it("declines a pending booking and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    renderActions({ status: "pending_approval" });
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/bookings/booking_123/decline", {
        method: "POST",
      });
      expect(refresh).toHaveBeenCalledOnce();
    });
  });

  it("cancels a confirmed booking and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    renderActions({ status: "confirmed" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/bookings/booking_123/cancel", {
        method: "POST",
      });
      expect(refresh).toHaveBeenCalledOnce();
    });
  });

  it("shows an error when an action fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 409 })));

    renderActions({ status: "pending_approval" });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await expect(
      screen.findByText("Could not update booking. Please refresh and try again."),
    ).resolves.toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });
});

function renderActions(overrides: Partial<Parameters<typeof BookingActions>[0]> = {}) {
  return render(
    <BookingActions
      bookingId="booking_123"
      status="confirmed"
      startsAt="2026-06-08T17:00:00.000Z"
      partySize={4}
      notes={null}
      timeZone="Europe/London"
      {...overrides}
    />,
  );
}
