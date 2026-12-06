# Design

## Context

See proposal.md for why this change exists. Specs in this change are the behavior contract. This file is the approach.

Observed runtime:

- Next.js 16.2.10 App Router, React 19, TypeScript. One proxy file, `src/proxy.ts`, which replaced middleware. Proxy defaults to the Node.js runtime. The repo has no `instrumentation.ts`, no `error.tsx`, and no Docker files.
- `src/proxy.ts` probes `API_URL` + `/health` before `/`, `/artists`, `/gallery`, and `/dashboard`. Next compiles matcher `/` as the root route only (`isRoot` in `getMiddlewareMatchers`), not as every path. There is no in-function path allowlist. The probe result is cached on `globalThis` in `src/lib/api-health.ts`.
- Pages and server actions call the Fly.io API through `src/lib/api-client.ts`. That client attaches the session bearer token and does not log status, path, or failures. Non-OK responses are often turned into `{ success: false }` with no log. `catch` blocks call `console.error`.
- `src/auth.ts` posts email and password to `/api/auth/login` and `console.error`s the thrown value. The contact form posts name, email, and message to `/api/contact`, which has no route, and the browser catch shows a fixed error string.
- Client `console.error` calls live in hooks and gallery components. Next can mirror browser console text to the dev terminal (`logging.browserToTerminal`). That mirror is not a collector and does not run in production.
- Docs constraint: proxy must pass data to the app through request headers, not through a shared logger module. `onRequestError` in `src/instrumentation.ts` is the supported hook for uncaught server errors and receives method, path, headers, and route type (`render`, `route`, `action`, `proxy`).
- No deploy manifest exists for this Next app. Acceptance is a local Node process plus a local Compose stack.
- Host ports already taken on this machine: Next.js `3000`, Grafana `3001`, Loki `3101`. The running containers are `grafana` (`grafana/grafana:latest`, `3001:3001`) and `loki` (`grafana/loki:3.7.0`, `3101:3101`). Loki listens on `3101` inside the container. Do not use Loki's default `3100` or Grafana's default `3000`.

Three log origins stay distinct:

- Client: the browser posts a small report to the Next server. Alloy never reads the browser console.
- Server: route handlers, server actions, the API client, auth, and `onRequestError` write JSON from the Node process.
- Infrastructure: Alloy and Loki write their own logs. Those lines are not application events and do not use the application schema.

## Goals / Non-Goals

**Goals:**

- One JSON line schema, one request ID per handled request, and redaction before write.
- Loki via Alloy, started and stopped without the Next process.
- A provisioned Grafana dashboard whose numbers match the LogQL in version control.
- A closed-by-default fault set that proves the specs on a laptop.
- p95 file-append to Loki query under 5 seconds across 20 spaced samples.

**Non-Goals:**

- Collecting logs from `chroma-garcia-api` on Fly.io, building `/api/contact`, or changing successful action payloads.
- OpenTelemetry, Prometheus, Tempo, Promtail, or a second log vendor.
- Treating `logging.browserToTerminal` as the client pipeline.
- Shipping a production log host. The contracted path is local Node plus local Compose.

## Decisions

### 1. Small Node logger, dual write

Add `src/lib/logger.ts` that emits one JSON object per event. It writes the line to stdout and, when `LOG_FILE` is set, appends the same line to that file.

Alloy tails the file only. Next's own text logs stay on stdout and stay out of Loki. The Next process stays on `npm run dev` / `npm start` and is not a Compose service.

Alternatives rejected:

- A logging library. The process only needs `JSON.stringify` plus an append. No new runtime dependency.
- The app pushing to Loki. That removes Alloy, which the collection spec requires.
- Running Next inside Compose and scraping container stdout. The app would no longer start without Docker.

`LOG_FILE` default is unset, so a developer who never starts the stack gets stdout JSON and no `logs/` directory. Docs and `.env.example` set `LOG_FILE=./logs/app.jsonl` for the acceptance path. `.gitignore` ignores `/logs`.

Rotate at 10 MB by renaming the live file to a single backup and opening a new file. Alloy's path glob includes both. This bounds disk use without another service.

### 2. Flat JSON schema

Queryable fields are top-level so LogQL `| json` can filter without nested paths. Omit empty fields.

| Field | Rule |
| --- | --- |
| `timestamp` | ISO-8601 UTC |
| `level` | `debug`, `info`, `warn`, `error` |
| `service` | `LOG_SERVICE_NAME`, default `chroma-garcia` |
| `environment` | `APP_ENV`, else `NODE_ENV`, else `development` |
| `requestId` | UUID version 4 |
| `source` | `server`, `client`, or `instrumentation` |
| `event` | Stable name, for example `api.request.failed` |
| `message` | Short static text, not a dumped object |
| `method` | HTTP method when the event is HTTP |
| `endpoint` | Path only. No query string, so search text cannot land in the line |
| `status` | Number when a status exists |
| `scenario` | Fault name only on fault logs |
| `errorName`, `errorMessage`, `digest` | Error details. `errorMessage` capped at 500 characters. No stack in the default line |

Do not log successful requests. Volume would hide failures, and the specs ask for error, API-failure, validation, and exception lines. Probe failures log only when cached health flips from ok to not ok (`api.health.unavailable`), not on every poll of `/api/health`.

Alloy labels are low cardinality: `service`, `environment`, `level`. `endpoint`, `status`, `event`, and `requestId` stay JSON fields.

### 3. Request ID in the existing proxy

Next allows one proxy function. Extend `src/proxy.ts`. Do not add a second proxy file.

Header name: `x-request-id`. Accept an inbound value only when it is a UUID version 4. Otherwise generate one with `crypto.randomUUID()`. Never write the rejected value.

On every proxied request:

1. Resolve the ID.
2. Set it on the forwarded request headers via `NextResponse.next({ request: { headers } })`.
3. Echo it on the response headers, including redirects.

The health probe stays on an explicit allowlist inside the function: `/`, `/artists` and children, `/gallery` and children, `/dashboard` and children. `/waking-up`, `/api/*`, `/login`, `/contact`, and fault routes are not probed. Widen the matcher with a negative lookahead that skips `_next/static`, `_next/image`, and common static extensions, so API routes, server-action posts, login, and contact receive an ID. The allowlist, not the matcher, owns probe scope. Apply must confirm the four current areas still probe and that `/contact` and `/waking-up` do not.

Do not import the logger into the proxy. The proxy only stamps headers. Server code reads the ID with `headers()` from `next/headers`.

`api-client.ts` copies that ID onto the outbound Fly request. This app cannot force Fly to log it.

Redirects start a new browser request. The redirect response carries the original ID. The follow-up navigation gets its own ID. Do not put the ID in the URL.

Server actions do not expose response headers to the caller. Existing action result types stay unchanged. Their server logs still carry the proxy ID. The client beacon for an action `catch` uses a new client ID unless the caller already has one. Controlled fault responses return `requestId` in JSON, which is what the correlation spec measures.

Contact form: the browser creates the UUID, sends it on the existing POST, and on failure sends the same ID to the beacon with no form fields. The visible error string stays the one in the form today.

### 4. Where lines are written

One upstream log inside `api-client.ts` for a non-OK status or a failed `fetch`. 4xx is `warn`. 5xx and network failure are `error`. Do not log the response body. Callers that already turn a non-OK status into `{ success: false }` must not log that same failure again.

`catch` blocks that today call `console.error` log only unexpected exceptions, with `event` set to a stable name per call site. Replace those calls. Do not log artist, artwork, or form payloads. Delete the `console.log(artist)` on the artist edit page instead of sending that object to the logger.

`src/instrumentation.ts` exports `onRequestError`. It logs `source: "instrumentation"` and `event: "server.exception"` on the Node runtime only, and it reads `x-request-id` from the request headers passed into the hook. It does not `fetch` an external reporter.

`src/auth.ts` logs `auth.login.failed` with status when the login request fails. It does not log credentials, the token, or the response body.

Client beacon: `POST /api/observability/client-error`. This route stays available when faults are off, including production, because real browser errors need it. Accepted JSON keys are only `requestId`, `event`, `message`, `errorName`, `path`, and `scenario`. Unknown keys are dropped. Body limit 4 KB. Free text is scrubbed and capped. In-memory limit 30 reports per minute per process; further reports in the window return 429 and produce one `warn` line. The limiter does not span processes.

### 5. Redaction

Scrub before `JSON.stringify`. Drop object keys whose names match `password`, `token`, `accessToken`, `authorization`, `cookie`, `set-cookie`, `email`, `secret`, and `message` (contact body). Replace bearer-token and email-shaped substrings in remaining strings. Never pass `FormData`, the NextAuth credentials object, or `session.accessToken` into the logger.

A unit-level check uses a canary password, a canary bearer token, and a canary contact message. The log line and the log file must not contain those strings.

### 6. Compose stack, separate from the app

File: `docker-compose.observability.yml` at the repo root. Config lives under `observability/`. Do not create a default `docker-compose.yml`, or a plain `docker compose up` would start this stack by surprise.

Services, and no others:

| Service | Image line | Host port | Container port |
| --- | --- | --- | --- |
| Loki | Grafana Loki 3, TSDB, filesystem | `3101` | `3101` |
| Alloy | Grafana Alloy 1 | `12345` | `12345` |
| Grafana | Grafana 13.3.2, the version already bound to this port | `3001` | `3001` |

Port lock: Grafana host port is `3001` because Next.js uses `3000`. Loki host port is `3101`, and Loki's `http_listen_port` is `3101`, because `3100` would collide with the usual Loki port and with the container that is already bound here. Grafana `GF_SERVER_HTTP_PORT` is `3001`. Do not publish `3000` or `3100`. If `grafana` or `loki` is already bound to those ports, do not start a second copy.

Pin exact patch tags at apply time. Do not use `latest`. The running Grafana image is `latest` today; a compose file added by this change still pins a tag.

Volumes:

- `loki_data` on Loki's data path
- `grafana_data` on Grafana's data path
- `alloy_data` on Alloy's storage path, so file positions survive a restart
- Bind mount `./logs` read-only at `/var/log/chroma` for Alloy

`auth_enabled: false` on Loki. Retention 168 hours so a laptop disk does not grow without a limit. Compactor retention enabled. A new publish should bind `127.0.0.1`. The containers already running are on `0.0.0.0:3001` and `0.0.0.0:3101`. Leave those ports in place.

Health checks:

- Loki: `GET http://127.0.0.1:3101/ready`
- Alloy: `GET http://127.0.0.1:12345/-/ready` with `--server.http.listen-addr=0.0.0.0:12345`
- Grafana: `GET http://127.0.0.1:3001/api/health`

Alloy River config:

- `local.file_match` on `/var/log/chroma/*.jsonl` with labels `service=chroma-garcia` and `environment` from an env var
- `loki.source.file` forwarded through `loki.process` that parses JSON and promotes `level` to a label
- `loki.write` to `http://loki:3101/loki/api/v1/push` with batch wait of 1 second
- Alloy's own `logging` block `write_to` that same writer, labeled `service=alloy`

No Docker socket. If the pinned Alloy build rejects `logging.write_to`, write Alloy's own log to a file in the mounted directory and let the same file source collect it. Do not add a container-log scraper.

Grafana admin user and password come from `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD`. No anonymous auth. No password literal in the compose file. `.env.example` leaves the password empty.

Commands:

```bash
docker compose -f docker-compose.observability.yml up -d
docker compose -f docker-compose.observability.yml down
```

`down` does not delete volumes. A documented `down -v` wipes local logs and is not the default stop.

### 7. Dashboard and LogQL

Source of queries: `observability/logql.json`. The provisioned dashboard copies those expressions. An acceptance check fails if a panel expression drifts from that file.

Provisioning, all versioned:

- `observability/grafana/provisioning/datasources/loki.yml` with uid `loki` and URL `http://loki:3101`
- `observability/grafana/provisioning/dashboards/provider.yml`
- `observability/grafana/dashboards/chroma-garcia.json`

Dashboard uid `chroma-garcia-logs`. Default time range 15 minutes. Template variable `requestId` (text).

Panels and the query each one binds:

| Panel | Query intent |
| --- | --- |
| Total application errors | count of `service=chroma-garcia` lines with `level=error` in the range |
| Errors by severity | count grouped by `level` |
| HTTP status distribution | count grouped by `status` where `status` is present |
| API request failures | count of `event=api.request.failed` |
| Error trend | errors per minute over the range |
| Failing endpoints | top 10 `endpoint` values among `level=error` |
| Request investigation | log rows filtered by `$requestId` |
| Collection health | count of `service=alloy` and `level=error` in the range; zero is healthy. A second stat shows app lines ingested in the range so a fault run is visible |

Named queries also live in `observability/logql.json` for direct Loki calls:

- `application_errors`
- `by_request_id` (placeholder `$requestId`)
- `failing_endpoints`
- `collector_errors`

Do not add Prometheus to paint "up". Service health is the Compose health checks. The collection panel is the Alloy error count plus ingested app volume.

### 8. Controlled faults

Flag: `OBSERVABILITY_FAULTS=1` and `NODE_ENV` is not `production`. Otherwise the route and page respond 404 and write nothing.

- `POST /api/observability/faults/validation` returns 400 and logs `validation.failed` at `warn`. No field values.
- `POST /api/observability/faults/server-exception` throws. The only expected JSON line is `onRequestError` (`server.exception`). The route does not log before the throw.
- `POST /api/observability/faults/upstream-failure` fetches `http://127.0.0.1:9/synthetic` through the same helper as the API client. It does not change `API_URL` and does not call Fly, login, or contact.
- `POST /api/observability/faults/service-unavailable` returns 503 and logs `service.unavailable`. It must not call `markApiState`.
- `/dev/observability` is unlinked. Its button throws in the browser and posts the beacon with `scenario=client-error` and the same request ID. Not in the nav.

Each HTTP fault returns `{ "scenario", "requestId" }`. Data is synthetic. The page is absent from public navigation.

Apply must confirm a thrown route handler produces one `onRequestError` line for that request ID. If Next emits an extra JSON line, keep a single application line and record the exception in the test.

### 9. How a passing run is judged

Script: `scripts/observability-acceptance.mjs`. It assumes the stack is healthy, `LOG_FILE` is set, and faults are enabled. It does not start Docker itself.

| Check | Pass |
| --- | --- |
| Log accuracy | Each of the five scenarios returns a request ID, and Loki contains the expected `event`, `level`, and `scenario` for that ID |
| Correlation | For every scenario ID, every `chroma-garcia` line with that ID shares it, and the line count matches the expected count (one) |
| Metadata | Each error line has `timestamp`, `level`, `service`, `environment`, `requestId`. HTTP scenarios also have `method`, `endpoint`, and `status` |
| Latency | 20 unique lines, at least 1 second apart. p95 of append time to Loki `query_range` hit is under 5000 ms |
| Dashboard | For the fault window, total errors and per-level counts from the panel expressions equal a direct Loki query. Drift check between `logql.json` and dashboard JSON passes |
| Isolation | With faults on, `GET /` and the contact POST still behave as before. With faults off, every fault URL is 404. With `NODE_ENV=production`, fault URLs are 404 even if the flag is set |
| Secrets | Canary password, bearer token, and contact message do not occur in `LOG_FILE` or in Loki |

Contact isolation uses the existing form POST and expects the current error path, not a new success path.

### 10. Docs

`docs/observability.md` covers prerequisites, env vars, start, stop, `down -v` warning, health URLs, the fault flag, the acceptance script, LogQL, and what to do when Alloy is stopped or the log file path does not match the bind mount. It must list the reserved ports: Next.js `3000`, Grafana `http://127.0.0.1:3001`, Loki `http://127.0.0.1:3101`. Add a short pointer from the root README. Do not rewrite the README's stale phase description in this change.

## Risks / Trade-offs

- [Proxy matcher is wider, so a bug could probe new paths and redirect them to `/waking-up`] → Probe uses an explicit allowlist. Apply verifies `/contact` and `/waking-up` are not probed.
- [Server-action callers never see the proxy request ID] → Fault tests return the ID in JSON. Existing action payloads stay unchanged. Document the gap.
- [Stdout still contains Next's text and, if a future change logs objects, secrets] → Loki reads the JSON file only. Redaction sits in the one logger. Review any new `console.*` in the touched files.
- [Loki has no auth] → Prefer `127.0.0.1` for a new publish. Do not move the running Grafana or Loki ports.
- [A second stack takes `3000` or `3100`] → Grafana stays on `3001`. Loki stays on `3101` inside the container and on the host. Alloy and the Grafana datasource call `http://loki:3101`.
- [Log file on disk can hold error text] → Same redaction as Loki. `/logs` is gitignored. Rotation keeps one backup.
- [In-memory beacon limit resets on restart and is per process] → Enough for local dev and a single Node server. It is not a global rate limit.
- [Client beacon is reachable in production and can be spammed] → Size cap, key allowlist, and the per-process limit. It stores scrubbed error text, not form bodies.
- [10 MB rotation can duplicate or skip a line if Alloy reads mid-rename] → One backup file is in the glob. Acceptance does not rotate during the latency run.
- [Hosted Next (unknown; no manifest in repo) may have no durable file] → This change does not add a hosted collector. JSON on stdout is the portable half. A host-specific shipper is later work.
- [`onRequestError` might not see a route-handler throw, or might see a wrapped error without the original message] → Fault test asserts one line and uses `digest` when the message is wrapped. Adjust only the fault route, not the public pages.
- [Dashboard idle state shows zero app lines] → Zero app lines is not a failed health check. Alloy error count and Compose health checks are.

## Migration Plan

1. Land the logger, redaction, and proxy request ID. The app still runs with the stack stopped.
2. Replace existing `console.error` choke points and add the beacon. Success responses stay the same.
3. Add Compose, Alloy, and Loki on Grafana `3001` and Loki `3101`. Prove one file line reaches Loki. Do not bind `3000` or `3100`.
4. Provision Grafana from `logql.json`.
5. Add faults and `scripts/observability-acceptance.mjs`.
6. Write `docs/observability.md` and the README pointer.

Rollback is a code revert plus `docker compose -f docker-compose.observability.yml down`. Deleting volumes is optional and destroys only local observability data. No application database and no Fly schema change.

## Open Questions

None that change the specs or this approach. Pin image tags and confirm Alloy `logging.write_to` during apply. Both have a fixed fallback (pinned tag, or a file tail).
