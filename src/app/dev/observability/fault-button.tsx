"use client";

import { useState } from "react";

import { reportClientError } from "@/lib/report-client-error";

export default function FaultButton() {
  const [requestId, setRequestId] = useState<string | null>(null);

  function trigger() {
    const id = crypto.randomUUID();

    try {
      throw new Error("Synthetic client error");
    } catch (error) {
      reportClientError({
        requestId: id,
        event: "client.error",
        message: "Synthetic client error",
        errorName: error instanceof Error ? error.name : "Error",
        path: "/dev/observability",
        scenario: "client-error",
      });
      setRequestId(id);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <h1 className="font-display text-3xl">Observability faults</h1>
      <p className="mt-3 text-sm text-ink-soft">
        Development-only synthetic client error. No personal data is sent.
      </p>
      <button
        type="button"
        onClick={trigger}
        className="mt-6 bg-ink px-4 py-2 text-sm text-gesso"
      >
        Trigger client error
      </button>
      {requestId ? (
        <p className="mt-4 font-mono text-xs">requestId {requestId}</p>
      ) : null}
    </div>
  );
}
