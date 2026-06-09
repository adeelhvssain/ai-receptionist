import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import HomePage from "./page";

describe("HomePage", () => {
  it("links to the admin login and dashboard", () => {
    render(<HomePage />);

    expect(screen.getByRole("link", { name: "Admin login" }).getAttribute("href")).toBe(
      "/admin/login",
    );
    expect(screen.getByRole("link", { name: "Open dashboard" }).getAttribute("href")).toBe(
      "/admin/bookings",
    );
  });
});
