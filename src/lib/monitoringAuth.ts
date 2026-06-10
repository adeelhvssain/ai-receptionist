type MonitoringAuthEnv = Record<string, string | undefined>;

export type MonitoringAuthConfig = {
  apiSecret: string;
};

export function getMonitoringAuthConfigFromEnv(
  env: MonitoringAuthEnv = process.env,
): MonitoringAuthConfig | null {
  const apiSecret = env.MONITORING_API_SECRET;

  if (!apiSecret) {
    return null;
  }

  return {
    apiSecret,
  };
}

export function isMonitoringRequestAuthorized(
  request: Request,
  config: MonitoringAuthConfig,
): boolean {
  const authorizationHeader = request.headers.get("authorization");
  const bearerPrefix = "Bearer ";

  if (!authorizationHeader?.startsWith(bearerPrefix)) {
    return false;
  }

  return constantTimeEqual(authorizationHeader.slice(bearerPrefix.length), config.apiSecret);
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return difference === 0;
}
