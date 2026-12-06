import { NextResponse } from "next/server";

import { performApiRequest } from "@/lib/api-client";
import { faultsEnabled } from "@/lib/faults";
import { wasLogged } from "@/lib/logged-error";
import { currentRequestId, log } from "@/lib/logger";

type Context = {
  params: Promise<{
    scenario: string;
  }>;
};

function faultResponse(scenario: string, requestId: string, status: number) {
  return NextResponse.json(
    { scenario, requestId },
    {
      status,
      headers: { "x-request-id": requestId },
    },
  );
}

export async function POST(request: Request, context: Context) {
  if (!faultsEnabled()) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const { scenario } = await context.params;
  const requestId = await currentRequestId();
  const endpoint = new URL(request.url).pathname;

  if (scenario === "validation") {
    log({
      level: "warn",
      source: "server",
      event: "validation.failed",
      message: "Validation failed",
      requestId,
      method: "POST",
      endpoint,
      status: 400,
      scenario,
    });

    return faultResponse(scenario, requestId, 400);
  }

  if (scenario === "server-exception") {
    throw new Error("Synthetic server exception");
  }

  if (scenario === "upstream-failure") {
    try {
      await performApiRequest("http://127.0.0.1:9/synthetic", {
        method: "GET",
      });
    } catch (error) {
      if (!wasLogged(error)) {
        throw error;
      }
    }

    return faultResponse(scenario, requestId, 502);
  }

  if (scenario === "service-unavailable") {
    log({
      level: "error",
      source: "server",
      event: "service.unavailable",
      message: "Simulated service failure",
      requestId,
      method: "POST",
      endpoint,
      status: 503,
      scenario,
    });

    return faultResponse(scenario, requestId, 503);
  }

  return NextResponse.json({ error: "not found" }, { status: 404 });
}
