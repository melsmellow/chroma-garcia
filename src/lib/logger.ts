import fs from "fs";
import path from "path";

import { markLogged, wasLogged } from "@/lib/logged-error";
import { resolveRequestId } from "@/lib/request-id";

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogSource = "server" | "client" | "instrumentation";

export type LogFields = {
  level: LogLevel;
  message: string;
  requestId: string;
  source: LogSource;
  event: string;
  method?: string;
  endpoint?: string;
  status?: number;
  scenario?: string;
  errorName?: string;
  errorMessage?: string;
  digest?: string;
};

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const DROP_KEYS = new Set([
  "password",
  "token",
  "accesstoken",
  "authorization",
  "cookie",
  "set-cookie",
  "setcookie",
  "email",
  "secret",
  "message",
]);

const BEARER = /Bearer\s+\S+/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export const LOG_FILE_CAP_BYTES = 10 * 1024 * 1024;

const ALLOWED_KEYS = [
  "timestamp",
  "level",
  "service",
  "environment",
  "requestId",
  "source",
  "event",
  "message",
  "method",
  "endpoint",
  "status",
  "scenario",
  "errorName",
  "errorMessage",
  "digest",
] as const;

export function scrubText(value: string, max = 500): string {
  return value
    .replace(BEARER, "Bearer [redacted]")
    .replace(EMAIL, "[redacted]")
    .slice(0, max);
}

export function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    return scrubText(value);
  }

  if (Array.isArray(value)) {
    return value.map(redactValue);
  }

  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};

    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (DROP_KEYS.has(key.toLowerCase())) {
        continue;
      }

      out[key] = redactValue(child);
    }

    return out;
  }

  return value;
}

export function endpointPath(value: string): string {
  const withoutQuery = value.split("?")[0] ?? value;

  if (
    withoutQuery.startsWith("http://") ||
    withoutQuery.startsWith("https://")
  ) {
    try {
      return new URL(withoutQuery).pathname;
    } catch {
      return withoutQuery;
    }
  }

  return withoutQuery;
}

export function backupLogPath(filePath: string): string {
  if (filePath.endsWith(".jsonl")) {
    return `${filePath.slice(0, -".jsonl".length)}.1.jsonl`;
  }

  return `${filePath}.1.jsonl`;
}

export function appendCapped(
  filePath: string,
  line: string,
  cap = LOG_FILE_CAP_BYTES,
): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const nextSize = Buffer.byteLength(line);
  const currentSize = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;

  if (currentSize > 0 && currentSize + nextSize > cap) {
    const backup = backupLogPath(filePath);

    if (fs.existsSync(backup)) {
      fs.rmSync(backup);
    }

    fs.renameSync(filePath, backup);
  }

  fs.appendFileSync(filePath, line);
}

function environment(): string {
  return process.env.APP_ENV || process.env.NODE_ENV || "development";
}

function serviceName(): string {
  return process.env.LOG_SERVICE_NAME || "chroma-garcia";
}

function minLevel(): LogLevel {
  const raw = process.env.LOG_LEVEL;

  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }

  return "info";
}

export function formatLogLine(
  fields: LogFields & Record<string, unknown>,
): string {
  const redacted = redactValue(fields) as Record<string, unknown>;
  const record: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level: fields.level,
    service: serviceName(),
    environment: environment(),
    requestId: resolveRequestId(
      typeof redacted.requestId === "string" ? redacted.requestId : null,
    ),
    source: fields.source,
    event: fields.event,
    message: scrubText(String(redacted.message ?? fields.message), 500),
  };

  if (typeof redacted.method === "string") {
    record.method = redacted.method;
  }

  if (typeof redacted.endpoint === "string") {
    record.endpoint = endpointPath(redacted.endpoint);
  }

  if (typeof fields.status === "number") {
    record.status = fields.status;
  }

  if (typeof redacted.scenario === "string") {
    record.scenario = redacted.scenario;
  }

  if (typeof redacted.errorName === "string") {
    record.errorName = scrubText(redacted.errorName, 200);
  }

  if (typeof redacted.errorMessage === "string") {
    record.errorMessage = scrubText(redacted.errorMessage, 500);
  }

  if (typeof redacted.digest === "string") {
    record.digest = scrubText(redacted.digest, 200);
  }

  const safe: Record<string, unknown> = {};

  for (const key of ALLOWED_KEYS) {
    if (record[key] !== undefined) {
      safe[key] = record[key];
    }
  }

  return JSON.stringify(safe);
}

export function log(fields: LogFields & Record<string, unknown>): string {
  const line = formatLogLine(fields);

  if (LEVEL_RANK[fields.level] < LEVEL_RANK[minLevel()]) {
    return line;
  }

  process.stdout.write(`${line}\n`);

  const file = process.env.LOG_FILE;

  if (file) {
    appendCapped(file, `${line}\n`);
  }

  return line;
}

export async function currentRequestId(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    const headerList = await headers();

    return resolveRequestId(headerList.get("x-request-id"));
  } catch {
    return crypto.randomUUID();
  }
}

export async function logUnexpected(
  error: unknown,
  fields: {
    event: string;
    message: string;
    method?: string;
    endpoint?: string;
    status?: number;
  },
): Promise<void> {
  if (wasLogged(error)) {
    return;
  }

  markLogged(error);

  log({
    level: "error",
    source: "server",
    requestId: await currentRequestId(),
    event: fields.event,
    message: fields.message,
    method: fields.method,
    endpoint: fields.endpoint,
    status: fields.status,
    errorName: error instanceof Error ? error.name : "Error",
    errorMessage: error instanceof Error ? error.message : String(error),
  });
}
