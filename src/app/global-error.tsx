"use client";

import { useEffect } from "react";

import HttpStatusScreen from "@/components/HttpStatusScreen";

import "./globals.css";

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="font-body antialiased">
        <HttpStatusScreen status={null} onRetry={unstable_retry} />
      </body>
    </html>
  );
}
