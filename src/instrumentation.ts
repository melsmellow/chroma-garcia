import type { Instrumentation } from "next";

import { resolveRequestId } from "@/lib/request-id";

export async function register() {}

function digestOf(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error) {
    const digest = (error as { digest?: unknown }).digest;

    if (typeof digest === "string" && digest) {
      return digest;
    }
  }

  return undefined;
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { log } = await import("@/lib/logger");
  const header = request.headers["x-request-id"];
  const raw = Array.isArray(header) ? header[0] : header;

  log({
    level: "error",
    source: "instrumentation",
    event: "server.exception",
    message: "Unhandled server exception",
    requestId: resolveRequestId(typeof raw === "string" ? raw : null),
    method: request.method,
    endpoint: request.path,
    errorName: error instanceof Error ? error.name : "Error",
    errorMessage: error instanceof Error ? error.message : String(error),
    digest: digestOf(error),
  });
};
