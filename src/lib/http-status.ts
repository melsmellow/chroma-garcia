export type StatusRecovery = "known-page" | "retry";

export type StatusCopy = {
  status: number;
  title: string;
  explanation: string;
  recovery: StatusRecovery;
  fallback: boolean;
};

const CLIENT_FALLBACK = {
  title: "That request could not be completed",
  explanation:
    "The request could not be completed. The code on this screen is the status that came back.",
  recovery: "known-page" as const,
};

const SERVER_FALLBACK = {
  title: "The server could not finish this page",
  explanation:
    "The server could not finish loading this page. The code on this screen is the status that came back.",
  recovery: "retry" as const,
};

const SPECIFIC: Record<
  number,
  { title: string; explanation: string; recovery: StatusRecovery }
> = {
  400: {
    title: "This request was not valid",
    explanation:
      "The page request was malformed, so there is nothing here to show.",
    recovery: "known-page",
  },
  403: {
    title: "You cannot view this",
    explanation: "This content is not available to you.",
    recovery: "known-page",
  },
  404: {
    title: "This page is not here",
    explanation: "The page or work you asked for is not in the collection.",
    recovery: "known-page",
  },
  408: {
    title: "The request timed out",
    explanation:
      "The page request took too long and timed out before it could finish.",
    recovery: "known-page",
  },
  409: {
    title: "This page is in conflict",
    explanation:
      "This page could not be loaded because it conflicts with the current state of the work.",
    recovery: "known-page",
  },
  429: {
    title: "Too many requests",
    explanation:
      "Too many requests arrived at once. Wait a moment before trying again.",
    recovery: "known-page",
  },
  500: {
    title: "Something went wrong on our side",
    explanation: "Something inside the site failed while loading this page.",
    recovery: "retry",
  },
  502: {
    title: "A bad response came back",
    explanation:
      "The site received an invalid response from the service behind this page.",
    recovery: "retry",
  },
  503: {
    title: "The service is unavailable",
    explanation: "The service behind this page is unavailable right now.",
    recovery: "retry",
  },
  504: {
    title: "The service timed out",
    explanation: "The service behind this page did not answer in time.",
    recovery: "retry",
  },
};

export function getStatusCopy(status: number): StatusCopy {
  const specific = SPECIFIC[status];

  if (specific) {
    return { status, fallback: false, ...specific };
  }

  if (status >= 500 && status <= 599) {
    return { status, fallback: true, ...SERVER_FALLBACK };
  }

  if (status >= 400 && status <= 499) {
    return { status, fallback: true, ...CLIENT_FALLBACK };
  }

  return { status, fallback: true, ...SERVER_FALLBACK };
}

export const clientFallbackExplanation = CLIENT_FALLBACK.explanation;
export const serverFallbackExplanation = SERVER_FALLBACK.explanation;
