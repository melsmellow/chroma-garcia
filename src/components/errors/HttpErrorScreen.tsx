"use client";

import Link from "next/link";

import { getStatusCopy } from "@/lib/http-status";

type HttpErrorScreenProps = {
  status: number;
  knownPageHref?: string;
  knownPageLabel?: string;
  onRetry?: () => void;
};

export default function HttpErrorScreen({
  status,
  knownPageHref = "/",
  knownPageLabel = "Back home",
  onRetry,
}: HttpErrorScreenProps) {
  const copy = getStatusCopy(status);

  function retry() {
    if (onRetry) {
      onRetry();
      return;
    }

    window.location.reload();
  }

  return (
    <section className="flex min-h-[70vh] items-center justify-center px-6 py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono-label text-xs uppercase tracking-[0.25em] text-coral">
          {copy.status}
        </p>

        <h1 className="mt-6 font-display text-5xl leading-[0.95] sm:text-6xl">
          {copy.title}
        </h1>

        <p className="mx-auto mt-8 max-w-xl text-base leading-8 text-ink-soft sm:text-lg">
          {copy.explanation}
        </p>

        <div className="mt-10 flex justify-center">
          {copy.recovery === "retry" ? (
            <button
              type="button"
              onClick={retry}
              className="border border-ink bg-ink px-6 py-3 font-mono-label text-xs uppercase tracking-[0.14em] text-gesso transition-transform hover:-translate-y-0.5"
            >
              Try again
            </button>
          ) : (
            <Link
              href={knownPageHref}
              className="border border-ink bg-ink px-6 py-3 font-mono-label text-xs uppercase tracking-[0.14em] text-gesso transition-transform hover:-translate-y-0.5"
            >
              {knownPageLabel}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
