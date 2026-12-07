"use client";

import HttpErrorScreen from "@/components/errors/HttpErrorScreen";

import "./globals.css";

export default function GlobalError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="font-body antialiased">
        <HttpErrorScreen status={500} onRetry={unstable_retry} />
      </body>
    </html>
  );
}
