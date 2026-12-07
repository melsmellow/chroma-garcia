"use client";

import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

export default function PublicError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <HttpErrorScreen status={500} onRetry={unstable_retry} />;
}
