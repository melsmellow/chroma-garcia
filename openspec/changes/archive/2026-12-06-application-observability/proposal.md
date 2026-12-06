# Proposal

## Why

Chroma Garcia (Next.js 16.2.10, App Router, React 19) records failures as unstructured `console.error` strings. There is no request id, no shared log schema, and no store operators can query. A production failure in a server action, an upstream call to the Fly.io API (`API_URL`), or the browser cannot be traced across layers.

The app already has a request path worth instrumenting, not replacing. `src/proxy.ts` gates `/`, `/artists`, `/gallery`, and `/dashboard` on a backend health probe. `src/lib/api-client.ts` is the single outbound HTTP client. Server actions in `src/actions/` and NextAuth in `src/auth.ts` catch errors and print them. The contact form POSTs `/api/contact`, which does not exist, and swallows the failure in the browser. No `error.tsx`, `instrumentation.ts`, Docker Compose, or logger exists. README still describes an earlier mock-data phase; the running code is the source of truth.

Gaps:

- Upstream HTTP failures often return `{ success: false }` or throw with no status, method, or path logged. Only some `catch` blocks call `console.error`.
- Client errors stay in the browser. Next.js `logging.browserToTerminal` is development-only text and is not a collector.
- Login and contact handling can see passwords, bearer tokens, and form bodies. Nothing redacts them.
- The Fly.io API is a separate service. This app can log its own outbound calls. It cannot collect that service's logs.
- The app must keep running with `npm run dev` when the log stack is stopped.

## What Changes

- Add a structured JSON logger and a fixed log schema for server errors, upstream API failures, validation failures, uncaught server exceptions, and browser errors reported through a same-origin beacon.
- Stamp a `requestId` on incoming requests in the existing proxy, forward it on outbound API calls, and copy it onto matching log lines. Invalid inbound ids are replaced.
- Add a separate Docker Compose stack (Grafana Loki, Grafana Alloy, Grafana) that the Next.js process does not join. Alloy tails a JSON log file. The app stays startable on its own.
- Provision a version-controlled Grafana dashboard and the LogQL queries operators use to investigate failures.
- Add development-only fault routes and a dev page that emit known errors. They stay closed unless explicitly enabled, and they do not call the real contact or login flows.
- Document setup, start, stop, troubleshooting, and the acceptance tests.

No breaking API or page-contract changes. Existing success payloads, contact-form copy, and the health-probe allowlist stay as they are.

## Capabilities

### New Capabilities

- `application-logging`: Structured JSON logs, request correlation, redaction, and the server, client-beacon, and instrumentation sources that emit them.
- `log-collection`: Loki, Alloy, and Compose lifecycle, storage, health, and the ingestion path from the app log file.
- `observability-dashboard`: Provisioned Grafana dashboard panels and the LogQL used to check them.
- `controlled-failures`: Explicitly enabled development fault scenarios used to prove the three capabilities above.

### Modified Capabilities

- None. `openspec/specs/` has no existing capabilities.

## Impact

- Touches `src/proxy.ts` (request id only; probe behavior stays path-gated), `src/lib/api-client.ts`, `src/lib/api-health.ts` (state-transition probe failures), `src/auth.ts`, server actions that already `console.error`, and client catches that already `console.error`. Adds `src/lib/logger.ts`, `src/instrumentation.ts`, a client beacon route, and fault routes.
- New repo paths: `docker-compose.observability.yml`, `observability/` (Loki, Alloy, Grafana provisioning), `docs/observability.md`, gitignored `logs/`.
- New env vars for log file, level, service name, environment, fault flag, and Grafana admin password. No new application runtime dependency is required if Node can write JSON lines itself.
- Host ports are fixed: Next.js `3000`, Grafana `3001` (container `3001`), Loki `3101` (container `3101`). Do not assign Grafana `3000` or Loki `3100`.
- Out of scope: instrumenting `chroma-garcia-api` on Fly.io, building `/api/contact`, replacing NextAuth, adding Prometheus, Tempo, OpenTelemetry, or a second log vendor, and rewriting public pages.
