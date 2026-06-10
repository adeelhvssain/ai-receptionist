import {
  getMonitoringAuthConfigFromEnv,
  isMonitoringRequestAuthorized,
} from "@/lib/monitoringAuth";
import { getMonitoringSummary } from "@/server/monitoring/getMonitoringSummary";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const config = getMonitoringAuthConfigFromEnv();

  if (!config) {
    return Response.json(
      {
        error: "monitoring_auth_not_configured",
      },
      { status: 503 },
    );
  }

  if (!isMonitoringRequestAuthorized(request, config)) {
    return Response.json(
      {
        error: "monitoring_auth_required",
      },
      { status: 401 },
    );
  }

  return Response.json(await getMonitoringSummary());
}
