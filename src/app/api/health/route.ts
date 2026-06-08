import { NextResponse } from "next/server";

import { getRuntimeReadiness } from "@/lib/runtimeReadiness";

export function GET(): Response {
  const readiness = getRuntimeReadiness();

  return NextResponse.json(
    {
      service: "purple-olive-ai-receptionist",
      ...readiness,
    },
    {
      status: readiness.status === "ok" ? 200 : 503,
    },
  );
}
