"use client";

import { resolveRequestId } from "@/lib/request-id";

type ClientReport = {
  requestId?: string;
  event: string;
  message: string;
  errorName?: string;
  path?: string;
  scenario?: string;
};

export function reportClientError(report: ClientReport): string {
  const requestId = resolveRequestId(report.requestId);

  const body = {
    requestId,
    event: report.event,
    message: report.message,
    errorName: report.errorName,
    path: report.path,
    scenario: report.scenario,
  };

  void fetch("/api/observability/client-error", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-request-id": requestId,
    },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => undefined);

  return requestId;
}
