import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EditBookingForm } from "./EditBookingForm";

const refresh = vi.fn();
const onCancel = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("EditBookingForm", () => {
  it("amends a booking and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ booking: {} }, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    renderForm();
    fireEvent.change(screen.getByLabelText("Date"), {
      target: {
        value: "2026-06-09",
      },
    });
    fireEvent.change(screen.getByLabelText("Time"), {
      target: {
        value: "19:00",
      },
    });
    fireEvent.change(screen.getByLabelText("Party"), {
      target: {
        value: "6",
      },
    });
    fireEvent.change(screen.getByLabelText("Notes"), {
      target: {
        value: "Birthday",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/bookings/booking_123", {
        body: JSON.stringify({
          startsAt: "2026-06-09T19:00:00",
          partySize: 6,
          notes: "Birthday",
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "PATCH",
      });
      expect(refresh).toHaveBeenCalledOnce();
    });
    await expect(screen.findByText("Booking updated.")).resolves.toBeTruthy();
  });

  it("shows a specific outside-hours error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: "outside_opening_hours",
          },
          { status: 422 },
        ),
      ),
    );

    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await expect(screen.findByText("Booking is outside opening hours.")).resolves.toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("closes the form", () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onCancel).toHaveBeenCalledOnce();
  });
});

function renderForm() {
  return render(
    <EditBookingForm
      bookingId="booking_123"
      startsAt="2026-06-08T17:00:00.000Z"
      partySize={4}
      notes={null}
      timeZone="Europe/London"
      onCancel={onCancel}
    />,
  );
}
