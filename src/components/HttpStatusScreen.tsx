"use client";

import Link from "next/link";

const KNOWN_STATUS: Record<number, { title: string; explanation: string }> = {
  400: {
    title: "This request could not be accepted",
    explanation: "The information sent was not valid.",
  },
  403: {
    title: "You cannot view this",
    explanation: "Your account does not have access to this page.",
  },
  404: {
    title: "Page not found",
    explanation: "That page or piece is not here.",
  },
  409: {
    title: "This conflicts with existing data",
    explanation: "What you asked for clashes with something already saved.",
  },
  422: {
    title: "Some of this information is not valid",
    explanation: "Check the details and try again.",
  },
  429: {
    title: "Please wait a moment",
    explanation: "Too many requests were sent. Try again shortly.",
  },
  500: {
    title: "Something went wrong on our side",
    explanation: "The page could not be loaded. Try again.",
  },
  502: {
    title: "The gallery service did not respond",
    explanation: "The connection to the gallery service failed.",
  },
  503: {
    title: "The gallery service is unavailable",
    explanation: "The gallery service cannot handle this request right now.",
  },
  504: {
    title: "The gallery service took too long",
    explanation: "The gallery service did not answer in time.",
  },
};

const SERVER_FALLBACK = {
  title: "Something went wrong on our side",
  explanation: "The page could not be loaded. Try again.",
};

const CLIENT_FALLBACK = {
  title: "This request was rejected",
  explanation: "The gallery could not complete this request.",
};

function copyFor(status: number | null) {
  if (status != null && KNOWN_STATUS[status]) {
    return {
      ...KNOWN_STATUS[status],
      code: status,
      recovery: status >= 500 ? ("retry" as const) : ("home" as const),
    };
  }

  if (status != null && status >= 500) {
    return { ...SERVER_FALLBACK, code: status, recovery: "retry" as const };
  }

  if (status != null && status >= 400) {
    return { ...CLIENT_FALLBACK, code: status, recovery: "home" as const };
  }

  return { ...SERVER_FALLBACK, code: null, recovery: "retry" as const };
}

const actionClass =
  "inline-flex bg-ink px-6 py-3 font-mono-label text-xs uppercase tracking-[0.14em] text-gesso transition-colors hover:bg-coral";

export default function HttpStatusScreen({
  status,
  retryHref,
  onRetry,
}: {
  status: number | null;
  retryHref?: string;
  onRetry?: () => void;
}) {
  const copy = copyFor(status);

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-6 py-24">
      <p className="font-mono-label text-xs uppercase tracking-[0.18em] text-coral">
        {copy.code == null ? "Error" : copy.code}
      </p>

      <h1 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">
        {copy.title}
      </h1>

      <p className="mt-4 text-lg leading-8 text-ink-soft">{copy.explanation}</p>

      <div className="mt-8">
        {copy.recovery === "home" ? (
          <Link href="/" className={actionClass}>
            Back home
          </Link>
        ) : onRetry ? (
          <button type="button" onClick={onRetry} className={actionClass}>
            Try again
          </button>
        ) : (
          <a href={retryHref || ""} className={actionClass}>
            Try again
          </a>
        )}
      </div>
    </section>
  );
}
