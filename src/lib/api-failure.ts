export const FALLBACK_API_MESSAGE = "Something went wrong.";

export type ParsedApiFailure = {
  status: number;
  message: string;
  fieldErrors?: Record<string, string>;
};

const FIELD_MAP_KEYS = ["errors", "fieldErrors", "details"] as const;

function readFieldMap(value: unknown): Record<string, string> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }

  const fieldErrors: Record<string, string> = {};

  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === "string" && raw.trim()) {
      fieldErrors[key] = raw;
      continue;
    }

    if (!Array.isArray(raw)) {
      continue;
    }

    const first = raw.find(
      (item): item is string => typeof item === "string" && item.trim().length > 0,
    );

    if (first) {
      fieldErrors[key] = first;
    }
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

function readMessage(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return undefined;
  }

  if (!("message" in body) || typeof body.message !== "string") {
    return undefined;
  }

  const message = body.message.trim();

  return message || undefined;
}

export function parseApiFailure(status: number, body: unknown): ParsedApiFailure {
  const message = readMessage(body) ?? FALLBACK_API_MESSAGE;

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { status, message };
  }

  const record = body as Record<string, unknown>;

  for (const key of FIELD_MAP_KEYS) {
    if (!(key in record)) {
      continue;
    }

    const fieldErrors = readFieldMap(record[key]);

    if (fieldErrors) {
      return { status, message, fieldErrors };
    }
  }

  return { status, message };
}

export type ApiResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      status: number;
      message: string;
    };

export async function toApiResult<T>(response: Response): Promise<ApiResult<T>> {
  const body = await readResponseBody(response);

  if (body === undefined) {
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: FALLBACK_API_MESSAGE,
      };
    }

    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    const parsed = parseApiFailure(response.status, body);

    return {
      ok: false,
      status: parsed.status,
      message: parsed.message,
    };
  }

  return {
    ok: true,
    data: body as T,
  };
}

export async function readResponseBody(response: Response): Promise<unknown | undefined> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
