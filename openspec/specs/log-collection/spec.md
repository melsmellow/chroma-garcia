# log-collection Specification

## Purpose

Collect the application's JSON log file into Grafana Loki through Grafana Alloy, in a Docker Compose stack the Next.js app does not have to join.

## Requirements

### Requirement: Independent stack lifecycle
Operators MUST be able to start and stop the log stack without running the Next.js process inside it. The application MUST still start with its existing command when the stack is stopped.

#### Scenario: Application runs without the stack
- **WHEN** the log stack is stopped and a developer starts the application with the existing dev command
- **THEN** the application serves its existing pages

#### Scenario: Stack runs without the application
- **WHEN** an operator starts the log stack while the application process is stopped
- **THEN** Loki, Alloy, and Grafana each pass their health checks

### Requirement: Stack membership
The local observability stack MUST run only Grafana Loki, Grafana Alloy, and Grafana. Acceptance tests MUST NOT require another observability vendor or a metrics backend.

#### Scenario: Running services
- **WHEN** an operator lists containers for the observability compose file
- **THEN** the only services are Loki, Alloy, and Grafana

### Requirement: Persistent storage
Loki MUST store ingested logs on a persistent volume that survives a Loki restart. Alloy MUST keep its read position across an Alloy restart so a restart does not duplicate the whole log file.

#### Scenario: Loki restart keeps logs
- **WHEN** a log line has been queryable in Loki and the Loki container is restarted
- **THEN** that same log line is still queryable

#### Scenario: Alloy restart does not duplicate the file
- **WHEN** Alloy has ingested a log file and is restarted without new lines being appended
- **THEN** a query for a unique line from before the restart returns that line once

### Requirement: File ingestion
Alloy MUST read JSON log lines from the application's configured log file and write them to Loki. Alloy MUST NOT be expected to read the browser console.

#### Scenario: Appended line becomes queryable
- **WHEN** the application appends one JSON log line to the configured log file while the stack is healthy
- **THEN** Loki returns that line with the same request ID and severity

### Requirement: Ingestion latency
Under normal local development conditions, the 95th percentile time from a line being appended to the log file until Loki returns it MUST be less than 5 seconds.

#### Scenario: Latency budget
- **WHEN** 20 unique log lines are appended at least one second apart while Loki and Alloy are healthy
- **THEN** the 95th percentile of append-to-queryable time is less than 5 seconds

### Requirement: Service health checks
Loki, Alloy, and Grafana MUST each expose a health check that fails when that service is not ready.

#### Scenario: Healthy services
- **WHEN** all three services are ready
- **THEN** each health check succeeds

#### Scenario: Alloy stopped
- **WHEN** Alloy is stopped and the application appends a new log line
- **THEN** the Alloy health check fails and Loki does not return that new line until Alloy is healthy again

### Requirement: Reserved host ports
Grafana MUST be published on host port 3001 and listen on 3001. Loki MUST be published on host port 3101 and listen on 3101. This stack MUST NOT publish port 3000 or port 3100.

#### Scenario: Grafana does not take the app port
- **WHEN** the log stack is running
- **THEN** Grafana answers on port 3001 and port 3000 is left for the Next.js app

#### Scenario: Loki is not on the default port
- **WHEN** Alloy or Grafana reaches Loki
- **THEN** the client uses port 3101 and this stack has no listener on port 3100

### Requirement: Configuration from the environment
Endpoints and the Grafana admin credential MUST be supplied by environment variables. The repository MUST NOT contain a live admin password.

#### Scenario: Grafana starts with an env password
- **WHEN** an operator starts the stack with a Grafana admin password set in the environment
- **THEN** Grafana accepts that password and the compose files do not embed a live password
