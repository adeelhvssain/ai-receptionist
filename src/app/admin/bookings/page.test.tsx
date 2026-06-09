import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { listBookingsPayload } from "@/server/bookings/listBookings";

import AdminBookingsPage from "./page";

vi.mock("@/server/bookings/listBookings", () => ({
  listBookingsPayload: vi.fn().mockResolvedValue({
    business: {
      id: "purple-olive-liverpool",
      name: "Purple Olive Liverpool",
      timeZone: "Europe/London",
    },
    date: "2026-06-08",
    bookings: [
      {
        id: "booking_123",
        startsAt: "2026-06-08T17:00:00.000Z",
        businessDate: "2026-06-08",
        partySize: 2,
        status: "confirmed",
        approvalReasons: [],
        notes: null,
        createdAt: "2026-06-08T12:00:00.000Z",
        customer: {
          id: "customer_123",
          name: "Adeel",
          phoneNumber: "+447700900000",
        },
      },
    ],
  }),
}));

vi.mock("./BookingActions", () => ({
  BookingActions: () => <div>Booking actions</div>,
}));

vi.mock("./CreateBookingForm", () => ({
  CreateBookingForm: () => <div>Create booking form</div>,
}));

vi.mock("./LogoutButton", () => ({
  LogoutButton: () => <button type="button">Log out</button>,
}));

const mockedListBookingsPayload = vi.mocked(listBookingsPayload);

describe("AdminBookingsPage", () => {
  it("renders bookings and a daily CSV export link", async () => {
    render(await AdminBookingsPage({ searchParams: Promise.resolve({ date: "2026-06-08" }) }));

    expect(mockedListBookingsPayload).toHaveBeenCalledWith({
      date: "2026-06-08",
    });
    expect(screen.getByRole("heading", { name: "Bookings for 2026-06-08" })).toBeTruthy();
    expect(screen.getByText("Adeel")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Export CSV" }).getAttribute("href")).toBe(
      "/api/admin/bookings/export?date=2026-06-08",
    );
  });
});
