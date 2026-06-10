import { describe, expect, it } from "vitest";

import { getMonitoringAuthConfigFromEnv, isMonitoringRequestAuthorized } from "./monitoringAuth";

describe("getMonitoringAuthConfigFromEnv", () => {
  it("returns null when the monitoring secret is missing", () => {
    expect(getMonitoringAuthConfigFromEnv({})).toBeNull();
  });

  it("returns configured monitoring auth", () => {
    expect(getMonitoringAuthConfigFromEnv({ MONITORING_API_SECRET: "secret" })).toEqual({
      apiSecret: "secret",
    });
  });
});

describe("isMonitoringRequestAuthorized", () => {
  it("accepts the configured bearer token", () => {
    const request = new Request("http://localhost/api/monitoring/summary", {
      headers: {
        authorization: "Bearer secret",
      },
    });

    expect(isMonitoringRequestAuthorized(request, { apiSecret: "secret" })).toBe(true);
  });

  it("rejects missing and incorrect bearer tokens", () => {
    expect(
      isMonitoringRequestAuthorized(new Request("http://localhost/api/monitoring/summary"), {
        apiSecret: "secret",
      }),
    ).toBe(false);
    expect(
      isMonitoringRequestAuthorized(
        new Request("http://localhost/api/monitoring/summary", {
          headers: {
            authorization: "Bearer wrong",
          },
        }),
        { apiSecret: "secret" },
      ),
    ).toBe(false);
  });
});
