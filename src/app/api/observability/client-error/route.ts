import { NextResponse } from "next/server";

import { currentRequestId, log } from "@/lib/logger";
import { resolveRequestId } from "@/lib/request-id";

const MAX_BODY_BYTES = 4 * 1024;
const WINDOW_MS = 60_000;
const LIMIT = 30;

type Bucket = {
  start: number;
  count: number;
  warned: boolean;
};

const buckets = new Map<string, Bucket>();

const ALLOWED = [
  "requestId",
  "event",
  "message",
  "errorName",
  "path",
  "scenario",
] as const;

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");

  return forwarded?.split(",")[0]?.trim() || "local";
}

function tooLarge(request: Request, text: string): boolean {
  const declared = Number(request.headers.get("content-length") || 0);

  return (
    (Number.isFinite(declared) && declared > MAX_BODY_BYTES) ||
    Buffer.byteLength(text) > MAX_BODY_BYTES
  );
}

export async function POST(request: Request) {
  const text = await request.text();

  if (tooLarge(request, text)) {
    return NextResponse.json({ error: "payload too large" }, { status: 413 });
  }

  const now = Date.now();
  const key = clientKey(request);
  const existing = buckets.get(key);
  const bucket =
    !existing || now - existing.start >= WINDOW_MS
      ? { start: now, count: 0, warned: false }
      : existing;

  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count > LIMIT) {
    if (!bucket.warned) {
      bucket.warned = true;

      log({
        level: "warn",
        source: "server",
        event: "client.error.rate_limited",
        message: "Client error reports exceeded the per-minute limit",
        requestId: await currentRequestId(),
        method: "POST",
        endpoint: "/api/observability/client-error",
        status: 429,
      });
    }

    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const source = parsed as Record<string, unknown>;
  const picked: Record<string, string> = {};

  for (const keyName of ALLOWED) {
    const value = source[keyName];

    if (typeof value === "string") {
      picked[keyName] = value;
    }
  }

  const requestId = resolveRequestId(picked.requestId);

  log({
    level: "error",
    source: "client",
    event: picked.event || "client.error",
    message: picked.message || "Client error",
    requestId,
    method: "POST",
    endpoint: picked.path || "/api/observability/client-error",
    scenario: picked.scenario,
    errorName: picked.errorName,
  });

  return new NextResponse(null, {
    status: 204,
    headers: { "x-request-id": requestId },
  });
}
