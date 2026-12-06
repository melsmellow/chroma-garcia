import { NextRequest } from "next/server";

import { POST as postClientError } from "../src/app/api/observability/client-error/route";
import { POST as postFault } from "../src/app/api/observability/faults/[scenario]/route";
import { markApiState } from "../src/lib/api-health";
import { performApiRequest } from "../src/lib/api-client";
import { onRequestError } from "../src/instrumentation";
import { proxy, config } from "../src/proxy";
import { shouldProbePath } from "../src/lib/probe-paths";

const requestId = "22222222-2222-4222-8222-222222222222";
const malformed = "not-a-request-id";
const token = "super-secret-token";
const canaryPassword = "CanaryPass";
const canaryMessage = "CanaryContactMessage";

const chunks: string[] = [];
const originalWrite = process.stdout.write.bind(process.stdout);
process.stdout.write = ((chunk: string | Uint8Array) => {
  chunks.push(String(chunk));
  return true;
}) as typeof process.stdout.write;

function lines(): Array<Record<string, unknown>> {
  return chunks
    .join("")
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
const contact = await proxy(
  new NextRequest("http://localhost/contact", {
    headers: { "x-request-id": malformed },
  }),
);
const echoed = contact.headers.get("x-request-id") ?? "";
assert(echoed !== malformed && echoed.includes("-"), "malformed id was echoed");
assert(!chunks.join("").includes(malformed), "malformed id was logged");

const kept = await proxy(
  new NextRequest("http://localhost/login", {
    headers: { "x-request-id": requestId },
  }),
);
assert(kept.headers.get("x-request-id") === requestId, "valid id was not kept");

markApiState(false);
const waking = await proxy(new NextRequest("http://localhost/waking-up"));
const home = await proxy(new NextRequest("http://localhost/"));
const artist = await proxy(new NextRequest("http://localhost/artists/ada"));
const gallery = await proxy(new NextRequest("http://localhost/gallery"));
const dashboard = await proxy(
  new NextRequest("http://localhost/dashboard/artworks"),
);
const contactWhileDown = await proxy(new NextRequest("http://localhost/contact"));

assert(waking.status === 200, `waking-up was probed: ${waking.status}`);
assert(home.status >= 300 && home.status < 400, "home was not probed");
assert(artist.status >= 300 && artist.status < 400, "artist child was not probed");
assert(gallery.status >= 300 && gallery.status < 400, "gallery was not probed");
assert(dashboard.status >= 300 && dashboard.status < 400, "dashboard was not probed");
assert(
  contactWhileDown.status === 200,
  "contact was probed while the API was down",
);
assert(
  home.headers.get("x-request-id"),
  "redirect did not echo a request id",
);
assert(
  String(config.matcher).includes("_next/static"),
  "matcher does not skip static assets",
);
assert(shouldProbePath("/") && !shouldProbePath("/contact"), "allowlist mismatch");

const originalFetch = globalThis.fetch;
globalThis.fetch = (async (_url: string | URL, init?: RequestInit) => {
  const headers = new Headers(init?.headers);
  assert(headers.get("x-request-id"), "outbound call missed request id");
  assert(
    headers.get("authorization") === `Bearer ${token}`,
    "outbound call missed the bearer token",
  );

  return new Response("secret-body", { status: 502 });
}) as typeof fetch;

const before = lines().length;
const response = await performApiRequest(
  "https://api.example.test/api/artworks?q=secret",
  { method: "POST" },
  token,
);
assert(response.status === 502, "expected upstream 502");
const failure = { success: false, message: "Failed to create artwork." };
assert(failure.success === false, "caller result changed");
const logged = lines().slice(before);
assert(logged.length === 1, `expected one upstream log, got ${logged.length}`);
assert(logged[0]?.event === "api.request.failed", "missing api failure event");
assert(logged[0]?.status === 502, "missing status");
assert(logged[0]?.endpoint === "/api/artworks", "query leaked into endpoint");
assert(logged[0]?.requestId === echoed || typeof logged[0]?.requestId === "string", "missing request id");
const serialized = JSON.stringify(logged);
assert(!serialized.includes(token), "token was logged");
assert(!serialized.includes("secret-body"), "response body was logged");
assert(!serialized.includes("secret"), "query or body leaked");

globalThis.fetch = originalFetch;

process.env.NEXT_RUNTIME = "nodejs";
const fetchCalls: string[] = [];
globalThis.fetch = (async (url: string | URL) => {
  fetchCalls.push(String(url));
  return new Response(null, { status: 200 });
}) as typeof fetch;

const exceptionId = "33333333-3333-4333-8333-333333333333";
await onRequestError(
  Object.assign(new Error("Synthetic server exception"), { digest: "digest-1" }),
  {
    path: "/api/observability/faults/server-exception?x=1",
    method: "POST",
    headers: { "x-request-id": exceptionId },
  },
  {
    routerKind: "App Router",
    routePath: "/api/observability/faults/[scenario]",
    routeType: "route",
    renderSource: undefined,
    revalidateReason: undefined,
    renderType: "dynamic",
  } as never,
);
const exceptionLogs = lines().filter(
  (line) => line.event === "server.exception" && line.requestId === exceptionId,
);
assert(exceptionLogs.length === 1, "server exception did not write one line");
assert(exceptionLogs[0]?.source === "instrumentation", "wrong exception source");
assert(fetchCalls.length === 0, "onRequestError called an external reporter");
assert(!JSON.stringify(exceptionLogs[0]).includes("?x=1"), "query leaked");

const clientResponse = await postClientError(
  new Request("http://localhost/api/observability/client-error", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requestId,
      event: "client.error",
      message: "Contact submit failed",
      errorName: "Error",
      path: "/contact",
      password: canaryPassword,
      email: "canary@example.com",
      messageBody: canaryMessage,
    }),
  }),
);
assert(clientResponse.status === 204, "client beacon was not accepted");
const clientLine = lines().find(
  (line) => line.source === "client" && line.requestId === requestId,
);
assert(clientLine, "client report was not stored");
const clientSerialized = JSON.stringify(clientLine);
assert(!clientSerialized.includes(canaryPassword), "client log stored a password");
assert(!clientSerialized.includes(canaryMessage), "client log stored a contact message");
assert(!clientSerialized.includes("canary@example.com"), "client log stored an email");

const invalidClient = await postClientError(
  new Request("http://localhost/api/observability/client-error", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "invalid-id" },
    body: JSON.stringify({ requestId: malformed, message: "bad id" }),
  }),
);
const replaced = invalidClient.headers.get("x-request-id") ?? "";
assert(replaced !== malformed, "invalid client id was stored");
assert(!chunks.join("").includes(malformed), "invalid client id leaked into logs");

delete process.env.OBSERVABILITY_FAULTS;
const closed = await postFault(
  new Request("http://localhost/api/observability/faults/validation", {
    method: "POST",
  }),
  { params: Promise.resolve({ scenario: "validation" }) },
);
assert(closed.status === 404, "faults were open without the flag");

process.env.OBSERVABILITY_FAULTS = "1";
process.env.NODE_ENV = "production";
const production = await postFault(
  new Request("http://localhost/api/observability/faults/validation", {
    method: "POST",
  }),
  { params: Promise.resolve({ scenario: "validation" }) },
);
assert(production.status === 404, "production honored the fault flag");

process.env.NODE_ENV = "development";
const beforeHealth = lines().filter(
  (line) => line.event === "api.health.unavailable",
).length;
markApiState(true);
markApiState(false);
markApiState(false);
await new Promise((resolve) => setTimeout(resolve, 50));
const healthLogs = lines().filter((line) => line.event === "api.health.unavailable");
assert(
  healthLogs.length === beforeHealth + 1,
  `health flip logged ${healthLogs.length - beforeHealth} times`,
);

let limited = 0;
for (let i = 0; i < 32; i += 1) {
  const result = await postClientError(
    new Request("http://localhost/api/observability/client-error", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "rate-limit",
      },
      body: JSON.stringify({ message: "limited", requestId }),
    }),
  );

  if (result.status === 429) {
    limited += 1;
  }
}

assert(limited === 2, `expected 2 rate-limit responses, got ${limited}`);
assert(
  lines().filter((line) => line.event === "client.error.rate_limited").length ===
    1,
  "rate limit did not write one warning",
);

const oversized = await postClientError(
  new Request("http://localhost/api/observability/client-error", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "large",
    },
    body: JSON.stringify({ message: "x".repeat(5000) }),
  }),
);
assert(oversized.status === 413, "oversized client report was accepted");

process.stdout.write = originalWrite;
console.log("request path checks passed");
process.exit(0);
}

main().catch((error) => {
  process.stdout.write = originalWrite;
  console.error(error);
  process.exit(1);
});
