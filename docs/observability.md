# Observability

Chroma Garcia writes JSON logs from the Next.js process. Grafana Loki stores them. Grafana Alloy tails the log file. Grafana shows the dashboard. The Next.js app is not a Compose service.

## Ports

| Process | URL |
| --- | --- |
| Next.js | http://127.0.0.1:3000 |
| Grafana | http://127.0.0.1:3001 |
| Loki | http://127.0.0.1:3101 |
| Alloy | http://127.0.0.1:12345 |

Do not publish Grafana on 3000 or Loki on 3100. Loki listens on 3101 inside the container as well. If a container already holds 3001 or 3101, do not start a second copy.

## Environment

Copy the keys in `.env.example`. Set `LOG_FILE=./logs/app.jsonl` when Alloy should collect logs. Set `GRAFANA_ADMIN_PASSWORD` in the shell or an untracked env file before starting Grafana from this repo. Do not commit a password.

`OBSERVABILITY_FAULTS=1` opens the fault routes only when `NODE_ENV` is not `production`.

## Start and stop

```bash
docker compose -f docker-compose.observability.yml up -d
docker compose -f docker-compose.observability.yml down
```

`down` keeps the volumes. `down -v` deletes Loki, Grafana, and Alloy data. Do not use `-v` unless you mean to wipe local logs.

The app stays independent:

```bash
npm run dev
```

## Health

```bash
curl -fsS http://127.0.0.1:3101/ready
curl -fsS http://127.0.0.1:3001/api/health
curl -fsS http://127.0.0.1:12345/-/ready
```

## Investigate

Queries live in `observability/logql.json`. The dashboard `chroma-garcia-logs` uses those expressions. Filter the request panel with the request id returned by a fault call.

## Faults

With `OBSERVABILITY_FAULTS=1` and a non-production server:

- `POST /api/observability/faults/validation`
- `POST /api/observability/faults/server-exception`
- `POST /api/observability/faults/upstream-failure`
- `POST /api/observability/faults/service-unavailable`
- `/dev/observability` for a synthetic browser error

These routes return 404 when the flag is off, and when `NODE_ENV=production`.

## Acceptance

```bash
node scripts/observability-acceptance.mjs
```

The script expects Loki on port 3101, Alloy tailing `./logs`, and the app on port 3000 with faults enabled.

## Troubleshooting

- Alloy ready check fails: the collector is stopped, so new lines stay in `./logs` until it is healthy.
- Loki has no line: `LOG_FILE` must be `./logs/app.jsonl`, and that directory is the Alloy mount.
- A second Compose project fails to bind: 3001 or 3101 is already taken. Use the running stack.
- Browser console text is not a log source. Client errors go through `POST /api/observability/client-error`.
