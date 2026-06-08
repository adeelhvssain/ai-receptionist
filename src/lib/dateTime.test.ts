import { describe, expect, it } from "vitest";

import { formatDateInTimeZone } from "./dateTime";

describe("formatDateInTimeZone", () => {
  it("formats the business-local date for a timestamp", () => {
    expect(formatDateInTimeZone(new Date("2026-06-08T23:30:00.000Z"), "Europe/London")).toBe(
      "2026-06-09",
    );
  });
});
