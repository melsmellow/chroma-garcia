import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const loki = process.env.LOKI_URL ?? "http://127.0.0.1:3101";
const logFile = process.env.LOG_FILE ?? "logs/app.jsonl";
const canaryPassword = "CanaryPass";
const canaryBearer = "CanaryBearer";
const canaryMessage = "CanaryContactMessage";

function fail(message) {
  console.error(message);
  process.exit(1);
}

function assert(condition, message) {
  if (!condition) {
    fail(message);
  }
}

async function lokiQuery(query) {
  const url = new URL("/loki/api/v1/query", loki);
  url.searchParams.set("query", query);
  const response = await fetch(url);

  if (!response.ok) {
    fail(`Loki query failed: ${response.status} ${query}`);
  }

  return response.json();
}

async function linesFor(requestId) {
  const url = new URL("/loki/api/v1/query_range", loki);
  const now = Date.now();
  url.searchParams.set(
    "query",
    `{service="chroma-garcia"} | json | requestId="${requestId}"`,
  );
  url.searchParams.set("start", String((now - 15 * 60 * 1000) * 1e6));
  url.searchParams.set("end", String((now + 60 * 1000) * 1e6));
  url.searchParams.set("limit", "20");
  const response = await fetch(url);

  if (!response.ok) {
    fail(`Loki query failed: ${response.status} ${await response.text()}`);
  }

  const body = await response.json();
  const streams = body.data?.result ?? [];

  return streams.flatMap((stream) =>
    (stream.values ?? []).map(([, line]) => JSON.parse(line)),
  );
}

async function waitForLine(requestId) {
  const started = Date.now();

  while (Date.now() - started < 8000) {
    const found = await linesFor(requestId);

    if (found.length > 0) {
      return { found, elapsed: Date.now() - started };
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  fail(`log for ${requestId} was not queryable within 8s`);
}

const drift = spawnSync(process.execPath, ["scripts/check-dashboard-drift.mjs"], {
  stdio: "inherit",
});
assert(drift.status === 0, "dashboard drift check failed");

const ready = await fetch(`${loki}/ready`);
assert(ready.ok, "Loki was not ready");

const home = await fetch(`${base}/`);
assert(home.status === 200, `home returned ${home.status}`);
const contactPage = await fetch(`${base}/contact`);
const contactHtml = await contactPage.text();
assert(contactPage.status === 200, `contact page returned ${contactPage.status}`);
assert(contactHtml.includes("Send Message"), "contact form is missing");
const contactSource = fs.readFileSync(
  "src/app/(public)/contact/contact-form.tsx",
  "utf8",
);
assert(
  contactSource.includes("isn't connected yet"),
  "contact form lost its existing error text",
);
const missingContact = await fetch(`${base}/api/contact`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "Ada", email: "ada@example.com", message: "hello" }),
});
assert(missingContact.status === 404, "contact endpoint behavior changed");

const scenarios = [
  {
    name: "validation",
    status: 400,
    event: "validation.failed",
    level: "warn",
  },
  {
    name: "upstream-failure",
    status: 502,
    event: "api.request.failed",
    level: "error",
  },
  {
    name: "service-unavailable",
    status: 503,
    event: "service.unavailable",
    level: "error",
  },
];

for (const scenario of scenarios) {
  const response = await fetch(
    `${base}/api/observability/faults/${scenario.name}`,
    { method: "POST" },
  );
  const body = await response.json();
  assert(response.status === scenario.status, `${scenario.name} status`);
  assert(body.requestId, `${scenario.name} did not return a request id`);
  const { found } = await waitForLine(body.requestId);
  assert(found.length === 1, `${scenario.name} log count ${found.length}`);
  const line = found[0];
  assert(line.event === scenario.event, `${scenario.name} event`);
  assert(line.level === scenario.level, `${scenario.name} level`);
  assert(line.requestId === body.requestId, `${scenario.name} request id`);
  assert(line.timestamp && line.service && line.environment, `${scenario.name} metadata`);
  assert(line.method && line.endpoint, `${scenario.name} http metadata`);

  if (scenario.name !== "upstream-failure") {
    assert(line.status === scenario.status, `${scenario.name} status field`);
  }

  const serialized = JSON.stringify(line);
  assert(!serialized.includes("/api/auth/login"), "upstream fault called login");
  assert(!serialized.includes("/api/contact"), "upstream fault called contact");
}

const exceptionId = crypto.randomUUID();
const exception = await fetch(
  `${base}/api/observability/faults/server-exception`,
  {
    method: "POST",
    headers: { "x-request-id": exceptionId },
  },
);
assert(exception.status >= 500, "server exception did not fail");
const exceptionLines = (await waitForLine(exceptionId)).found.filter(
  (line) => line.event === "server.exception",
);
assert(exceptionLines.length === 1, "server exception log count");
assert(exceptionLines[0].source === "instrumentation", "server exception source");

const clientId = crypto.randomUUID();
const client = await fetch(`${base}/api/observability/client-error`, {
  method: "POST",
  headers: { "content-type": "application/json", "x-request-id": clientId },
  body: JSON.stringify({
    requestId: clientId,
    event: "client.error",
    message: `Synthetic client error Bearer ${canaryBearer}`,
    errorName: "Error",
    path: "/dev/observability",
    scenario: "client-error",
    password: canaryPassword,
    email: "canary@example.com",
    note: canaryMessage,
  }),
});
assert(client.status === 204, "client beacon was rejected");
const clientLines = (await waitForLine(clientId)).found;
assert(clientLines.length === 1, "client log count");
assert(clientLines[0].source === "client", "client source");
assert(clientLines[0].scenario === "client-error", "client scenario");
const clientSerialized = JSON.stringify(clientLines);
assert(!clientSerialized.includes(canaryPassword), "password reached Loki");
assert(!clientSerialized.includes(canaryBearer), "bearer reached Loki");
assert(!clientSerialized.includes(canaryMessage), "contact message reached Loki");

const fileText = fs.existsSync(logFile) ? fs.readFileSync(logFile, "utf8") : "";
assert(!fileText.includes(canaryPassword), "password reached the log file");
assert(!fileText.includes(canaryMessage), "contact message reached the log file");

const queries = JSON.parse(
  fs.readFileSync(path.join("observability", "logql.json"), "utf8"),
);
const endpointQuery = queries.failing_endpoints.replaceAll("$__range", "15m");
const endpointBody = await lokiQuery(endpointQuery);
const endpoints = (endpointBody.data?.result ?? []).map(
  (row) => row.metric?.endpoint,
);
assert(
  endpoints.includes("/synthetic") || endpoints.includes("/api/observability/faults/upstream-failure"),
  `failing endpoint query missed the fault: ${endpoints.join(",")}`,
);

const samples = [];

for (let index = 0; index < 20; index += 1) {
  const requestId = crypto.randomUUID();
  const started = Date.now();
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  fs.appendFileSync(
    logFile,
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "error",
      service: "chroma-garcia",
      environment: "development",
      requestId,
      source: "server",
      event: "latency.probe",
      message: "latency probe",
    })}\n`,
  );
  const { elapsed } = await waitForLine(requestId);
  samples.push(elapsed);
  const gap = 1000 - (Date.now() - started);

  if (index < 19 && gap > 0) {
    await new Promise((resolve) => setTimeout(resolve, gap));
  }
}

samples.sort((left, right) => left - right);
const p95 = samples[Math.ceil(0.95 * samples.length) - 1];
assert(p95 < 5000, `p95 ingestion was ${p95}ms`);

const homeAfter = await fetch(`${base}/`);
assert(homeAfter.status === 200, "home changed after faults");

console.log(`acceptance passed, p95 ${p95}ms`);
