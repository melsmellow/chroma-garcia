# observability-dashboard Specification

## Purpose

Give operators a version-controlled Grafana dashboard whose panels match Loki for Chroma Garcia errors, endpoints, request IDs, and collection health.

## Requirements

### Requirement: Provisioned dashboard
Grafana MUST load the application observability dashboard and the Loki data source from files stored in version control, without a manual import.

#### Scenario: Grafana starts from provisioning
- **WHEN** an operator starts the log stack
- **THEN** Grafana shows the application observability dashboard and that dashboard queries Loki

### Requirement: Operational panels
The dashboard MUST include panels for total application errors, errors by severity, HTTP status code distribution, API request failures, error trend over time, most frequently failing endpoints, logs filtered by request ID, and log collection health.

#### Scenario: Panels are visible
- **WHEN** an operator opens the provisioned dashboard
- **THEN** each of those panels is present and bound to a Loki query

### Requirement: Dashboard matches the log store
For a controlled test window, each numeric panel MUST show the same count as its Loki query run directly against that window.

#### Scenario: Known error total
- **WHEN** a controlled test writes a known number of application error logs and no other application errors fall in the selected window
- **THEN** the total-errors panel equals that number and equals the direct Loki query for the window

#### Scenario: Severity split
- **WHEN** a controlled test writes a known count per severity in the selected window
- **THEN** the severity panel totals match those counts and the direct Loki query

### Requirement: Investigation queries
Version-controlled LogQL MUST be able to list application errors, isolate one request ID, rank failing endpoints, and show whether collection is healthy.

#### Scenario: Request ID query
- **WHEN** an operator runs the documented request-ID query with the ID from a controlled test
- **THEN** Loki returns the log lines for that request and no lines for a different request ID

#### Scenario: Failing endpoint query
- **WHEN** an operator runs the documented failing-endpoint query after controlled API failures
- **THEN** the result ranks the endpoints that produced those failures
