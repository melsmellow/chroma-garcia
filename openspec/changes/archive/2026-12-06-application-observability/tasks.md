# Tasks

## 1. Structured logger

- [x] 1.1 Add `src/lib/logger.ts` that writes one flat JSON line to stdout and, when `LOG_FILE` is set, appends the same line. Verify a sample error line contains `timestamp`, `level`, `service`, `environment`, and `requestId`, and that an unset `LOG_FILE` creates no `logs/` file.
- [x] 1.2 Redact password, token, authorization, cookie, email, and contact message fields, and scrub bearer and email substrings. Verify a canary password, bearer token, and contact message are absent from the written line.
- [x] 1.3 Rotate the log file at 10 MB and keep one backup. Verify the live file plus the backup stay under the cap and both match the Alloy glob `*.jsonl`.
- [x] 1.4 Add `LOG_FILE`, `LOG_LEVEL`, `LOG_SERVICE_NAME`, and `APP_ENV` to `.env.example`, and ignore `/logs` in `.gitignore`. Verify the example file contains keys only and no live secret.

## 2. Request correlation

- [x] 2.1 Stamp a UUID v4 `x-request-id` in `src/proxy.ts` on the forwarded request and on the response, including redirects. Replace a missing or malformed inbound id. Verify a valid inbound id is kept, a malformed id is absent from logs, and the response echoes the id.
- [x] 2.2 Keep the health probe on `/`, `/artists`, `/gallery`, `/dashboard`, and their children. Widen the matcher only enough to cover pages, API routes, and server-action posts, skipping Next static assets. Verify `/contact` and `/waking-up` are not probed and the four allowlisted areas still are.
- [x] 2.3 Copy that request id onto outbound calls in `src/lib/api-client.ts`. Verify the Fly request carries `x-request-id` and the Authorization value is not logged.

## 3. Existing error paths

- [x] 3.1 Log upstream non-OK and network failures once in `api-client.ts` (`warn` for 4xx, `error` for 5xx and network failure) with method, path, status when present, and no response body. Verify an existing action that returns `{ success: false }` does not write a second line for the same call.
- [x] 3.2 Replace existing `console.error` catches in server actions, auth, and client hooks with the logger or the client beacon. Delete the artist-object `console.log` on the artist edit page. Verify login failure and contact-form failure logs contain no password, token, name, email, or message, and the contact form still shows its current error text.
- [x] 3.3 Add `src/instrumentation.ts` `onRequestError` for the Node runtime, `source` `instrumentation`, event `server.exception`. Verify a thrown server error writes one JSON line and does not call an external reporter.
- [x] 3.4 Add `POST /api/observability/client-error` with the key allowlist, 4 KB cap, and 30 reports per minute per process. Verify a browser report with a valid id is stored as `source` `client`, an invalid id is replaced, and the beacon stays available when faults are off.
- [x] 3.5 Log `api.health.unavailable` only when cached health flips from ok to not ok. Verify repeated `/api/health` polls while the API stays down do not add a line per poll.

## 4. Loki, Alloy, and Grafana

- [x] 4.1 Add `docker-compose.observability.yml` and `observability/` config for Loki, Alloy, and Grafana only. Publish Grafana `3001:3001` and Loki `3101:3101`. Set Loki `http_listen_port` to `3101` and `GF_SERVER_HTTP_PORT` to `3001`. Do not publish `3000` or `3100`. If those containers already hold the ports, do not start a second copy. Verify `GET http://127.0.0.1:3101/ready` and `GET http://127.0.0.1:3001/api/health` succeed, and `npm run dev` still serves the app on port 3000 with the stack stopped.
- [x] 4.2 Mount persistent volumes for Loki data, Grafana data, and Alloy positions, and mount `./logs` read-only into Alloy. Point `loki.write` and the Grafana datasource at `http://loki:3101`. Verify a Loki restart still returns a line ingested before the restart, and an Alloy restart does not duplicate that line.
- [x] 4.3 Add Alloy file tailing for `*.jsonl`, promote `level` to a label, and forward Alloy's own logs without a Docker socket. Verify one appended JSON line is queryable in Loki with the same `requestId` and `level`, and browser console text is not required for that query.
- [x] 4.4 Read `GRAFANA_ADMIN_PASSWORD` from the environment. Verify the compose files contain no live password and Grafana accepts the env password.
- [x] 4.5 Document start, stop, `down -v`, and the reserved ports (Next.js `3000`, Grafana `http://127.0.0.1:3001`, Loki `http://127.0.0.1:3101`) in `docs/observability.md`, and add a short pointer from the root README. Verify the documented health commands succeed against the running stack.

## 5. Dashboard

- [x] 5.1 Add `observability/logql.json` and a provisioned dashboard with panels for total errors, severity, HTTP status, API failures, error trend, failing endpoints, logs by request id, and Alloy error count. Verify a fresh Grafana start on port 3001 shows the dashboard querying Loki on port 3101 with no manual import.
- [x] 5.2 Fail the check when a panel expression drifts from `observability/logql.json`. Verify the request-id query and the failing-endpoint query return the controlled lines they name.

## 6. Controlled faults

- [x] 6.1 Add fault routes and `/dev/observability` that return 404 unless `OBSERVABILITY_FAULTS=1` and `NODE_ENV` is not `production`. Verify the flag off, and `NODE_ENV=production` with the flag on, both return 404 and write no fault log.
- [x] 6.2 Implement validation (400), uncaught server exception, outbound fetch to `127.0.0.1:9`, simulated 503 that does not call `markApiState`, and a client beacon from the unlinked dev page. Verify each returns a `requestId` and writes one matching structured line, and the upstream scenario does not call login or contact.
- [x] 6.3 With faults enabled, verify `GET /` and the contact form still behave as they do with faults disabled.

## 7. Acceptance

- [x] 7.1 Add `scripts/observability-acceptance.mjs` covering accuracy, 100 percent request-id coverage, required metadata, p95 under 5 seconds for 20 spaced lines, dashboard counts equal to direct Loki queries on port 3101, fault isolation, and the canary secret search. Verify one run against the healthy stack exits 0.
