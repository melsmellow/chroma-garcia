"use client";

import { useEffect } from "react";

import HttpStatusScreen from "@/components/HttpStatusScreen";

export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    if (!error.digest?.startsWith("NEXT_HTTP_ERROR_FALLBACK")) {
      console.error(error);
    }
  }, [error]);

  if (error.digest?.startsWith("NEXT_HTTP_ERROR_FALLBACK")) {
    throw error;
  }

  return <HttpStatusScreen status={null} onRetry={unstable_retry} />;
}
