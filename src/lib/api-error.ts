export const GENERIC_API_MESSAGE = "Something went wrong.";

export type ApiFieldErrors = Record<string, string>;

export type ApiFailure = {
  status: number | null;
  message: string;
  fields: ApiFieldErrors;
};

export type ApiResult<T> =
  | { ok: true; data: T }
  | ({ ok: false } & ApiFailure);

export function networkFailure(): ApiFailure {
  return {
    status: null,
    message: GENERIC_API_MESSAGE,
    fields: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function joinMessages(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  if (!Array.isArray(value)) {
    return null;
  }

  const parts = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);

  return parts.length > 0 ? parts.join(" ") : null;
}

function lastSegment(path: unknown): string | null {
  if (typeof path === "string") {
    const segments = path
      .split(".")
      .map((segment) => segment.trim())
      .filter(Boolean);

    return segments.at(-1) ?? null;
  }

  if (!Array.isArray(path)) {
    return null;
  }

  const segments = path
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);

  return segments.at(-1) ?? null;
}

function fieldKey(item: Record<string, unknown>): string | null {
  return (
    lastSegment(item.path) ??
    lastSegment(item.field) ??
    lastSegment(item.param)
  );
}

function fieldsFromBody(body: unknown): ApiFieldErrors {
  if (!isRecord(body)) {
    return {};
  }

  const errors = body.errors;
  const fields: ApiFieldErrors = {};

  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (!isRecord(item)) {
        continue;
      }

      const key = fieldKey(item);
      const message = joinMessages(item.message);

      if (!key || !message || fields[key]) {
        continue;
      }

      fields[key] = message;
    }

    return fields;
  }

  if (!isRecord(errors)) {
    return {};
  }

  for (const [key, value] of Object.entries(errors)) {
    const message = joinMessages(value);

    if (!key.trim() || !message) {
      continue;
    }

    fields[key] = message;
  }

  return fields;
}

/**
 * Classify a parsed JSON body. A non-object body still keeps `status`
 * when the caller already knows the response was JSON.
 */
export function parseApiFailure(
  status: number | null,
  body: unknown,
): ApiFailure {
  const message = isRecord(body) ? joinMessages(body.message) : null;

  return {
    status,
    message: message ?? GENERIC_API_MESSAGE,
    fields: fieldsFromBody(body),
  };
}

/**
 * Read a response body once.
 *
 * JSON keeps the HTTP status. A non-JSON body, including an empty body,
 * is a failure with `status: null` so callers do not invent a code.
 */
export async function readApiResult<T>(
  response: Response,
): Promise<ApiResult<T>> {
  const text = await response.text();

  let body: unknown;

  try {
    body = text.trim() ? JSON.parse(text) : null;
  } catch {
    return { ok: false, ...networkFailure() };
  }

  if (body === null) {
    return { ok: false, ...networkFailure() };
  }

  if (!response.ok) {
    return { ok: false, ...parseApiFailure(response.status, body) };
  }

  return { ok: true, data: body as T };
}
