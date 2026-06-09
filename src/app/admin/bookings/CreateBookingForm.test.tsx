import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CreateBookingForm } from "./CreateBookingForm";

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

describe("CreateBookingForm", () => {
  it("creates a confirmed booking and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json(
        {
          booking: {
            status: "confirmed",
          },
        },
        { status: 201 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CreateBookingForm defaultDate="2026-06-08" />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Save booking" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerName: "Adeel",
          phoneNumber: "+447700900000",
          partySize: 2,
          startsAt: "2026-06-08T18:00:00",
          notes: undefined,
        }),
      });
      expect(refresh).toHaveBeenCalledOnce();
    });
    await expect(screen.findByText("Booking confirmed and saved.")).resolves.toBeTruthy();
  });

  it("shows a pending approval message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            booking: {
              status: "pending_approval",
            },
          },
          { status: 201 },
        ),
      ),
    );

    render(<CreateBookingForm defaultDate="2026-06-08" />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Save booking" }));

    await expect(screen.findByText("Booking saved for approval.")).resolves.toBeTruthy();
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

    render(<CreateBookingForm defaultDate="2026-06-08" />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Save booking" }));

    await expect(screen.findByText("Booking is outside opening hours.")).resolves.toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows a generic error when saving fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "invalid_request" }, { status: 400 })),
    );

    render(<CreateBookingForm defaultDate="2026-06-08" />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Save booking" }));

    await expect(
      screen.findByText("Could not save booking. Please check the details and try again."),
    ).resolves.toBeTruthy();
  });
});

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Adeel" },
  });
  fireEvent.change(screen.getByLabelText("Phone"), {
    target: { value: "+447700900000" },
  });
  fireEvent.change(screen.getByLabelText("Party size"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Time"), {
    target: { value: "18:00" },
  });
}
