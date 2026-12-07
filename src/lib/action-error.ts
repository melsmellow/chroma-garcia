import { unstable_rethrow } from "next/navigation";

import { FALLBACK_API_MESSAGE, parseApiFailure } from "./api-failure";

export type MutationFailure = {
  success: false;
  message: string;
  fieldErrors?: Record<string, string>;
};

export function rethrowNextControlFlow(error: unknown) {
  unstable_rethrow(error);
}

export function toMutationFailure(
  status: number,
  body: unknown,
  fallback: string,
): MutationFailure {
  const parsed = parseApiFailure(status, body);

  return {
    success: false,
    message: parsed.message === FALLBACK_API_MESSAGE ? fallback : parsed.message,
    ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
  };
}

export function caughtMutationFailure(
  error: unknown,
  fallback: string,
): MutationFailure {
  rethrowNextControlFlow(error);
  console.error(error);

  return {
    success: false,
    message: fallback,
  };
}
