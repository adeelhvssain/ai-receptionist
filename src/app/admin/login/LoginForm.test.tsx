import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LoginForm } from "./LoginForm";

const replace = vi.fn();
const refresh = vi.fn();
let currentSearchParams = new URLSearchParams("next=/admin/bookings?date=2026-06-08");

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh,
    replace,
  }),
  useSearchParams: () => currentSearchParams,
}));

afterEach(() => {
  currentSearchParams = new URLSearchParams("next=/admin/bookings?date=2026-06-08");
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("LoginForm", () => {
  it("signs in and redirects to the requested admin page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Username"), {
      target: {
        value: "admin",
      },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: {
        value: "password",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/admin/auth/login", {
        body: JSON.stringify({
          username: "admin",
          password: "password",
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      expect(replace).toHaveBeenCalledWith("/admin/bookings?date=2026-06-08");
      expect(refresh).toHaveBeenCalledOnce();
    });
  });

  it("shows an error for invalid credentials", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Username"), {
      target: {
        value: "admin",
      },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: {
        value: "wrong",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await expect(screen.findByText("Invalid username or password.")).resolves.toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("falls back to the bookings page for unsafe next paths", async () => {
    currentSearchParams = new URLSearchParams("next=https://example.com");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));

    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Username"), {
      target: {
        value: "admin",
      },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: {
        value: "password",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/admin/bookings");
    });
  });
});
