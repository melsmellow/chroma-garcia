"use client";

import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function DashboardError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <HttpErrorScreen
      status={500}
      knownPageHref="/dashboard"
      knownPageLabel="Dashboard"
      onRetry={unstable_retry}
    />
  );
}
