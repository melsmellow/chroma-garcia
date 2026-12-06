# application-logging Specification

## Purpose

Give Chroma Garcia one JSON log shape, a request ID that ties related lines together, and a bar on secrets and form contents.

## Requirements

### Requirement: Structured error logs
The application MUST emit application errors, upstream API failures, validation failures, and unexpected exceptions as single-line JSON logs.

#### Scenario: Unexpected server exception
- **WHEN** server-side handling throws an unexpected exception
- **THEN** the application writes one JSON log line that includes the error name and message

#### Scenario: Upstream API failure
- **WHEN** an outbound API call returns a non-success status or cannot connect
- **THEN** the application writes one JSON log line for that call and omits the response body

#### Scenario: Validation failure
- **WHEN** the application rejects a request because validation failed
- **THEN** the application writes one JSON log line whose reason does not include submitted field values

### Requirement: Required error metadata
Each structured error log MUST include timestamp, severity, service name, environment, and request ID. For an HTTP request or outbound HTTP call, it MUST also include HTTP method and endpoint, plus status code when one exists.

#### Scenario: HTTP error line
- **WHEN** a structured error log is written for an HTTP request or outbound HTTP call that has a status code
- **THEN** the line contains timestamp, severity, service name, environment, request ID, HTTP method, endpoint, and status code

#### Scenario: Exception without a status code
- **WHEN** a structured error log is written for a failure that has no HTTP status code
- **THEN** the line still contains timestamp, severity, service name, environment, request ID, and error details

### Requirement: Request correlation
The application MUST use one request ID for an incoming request, the logs produced while handling it, and outbound API calls made for it. A missing or invalid inbound ID MUST be replaced with a new ID and MUST NOT be copied into logs.

#### Scenario: Missing request ID
- **WHEN** an incoming request has no request ID
- **THEN** the application creates one ID, returns that ID to the caller, and writes it on logs for that request

#### Scenario: Valid inbound request ID
- **WHEN** an incoming request carries a valid request ID
- **THEN** logs for that request and the outbound API call use that same ID

#### Scenario: Invalid inbound request ID
- **WHEN** an incoming request carries an empty or malformed request ID
- **THEN** the application substitutes a new ID and does not write the malformed value in any log line

#### Scenario: Controlled request is traceable
- **WHEN** a controlled test request completes and the application logs it
- **THEN** every application log line for that request contains the same request ID the caller received

### Requirement: Client errors are logged by the server
A browser error MUST be reported to the application and stored as a structured log marked as client-originated. Browser console output MUST NOT be the collection path.

#### Scenario: Client error report
- **WHEN** the browser reports an error to the application with a valid request ID
- **THEN** the application writes a structured log marked as client-originated and stores that request ID

#### Scenario: Client report without a valid request ID
- **WHEN** the browser reports an error with a missing or invalid request ID
- **THEN** the application writes the structured log with a new request ID and does not store the invalid value

### Requirement: Sensitive data stays out of logs
Logs MUST NOT contain passwords, authentication tokens, authorization header values, or contact-form name, email, or message contents.

#### Scenario: Failed login
- **WHEN** credential authentication fails
- **THEN** no log line contains the submitted password or any authentication token

#### Scenario: Failed contact submission
- **WHEN** a contact-form submission fails
- **THEN** no log line contains the submitted name, email, or message

### Requirement: Existing success behavior stays
Logging MUST NOT change successful page responses, successful server-action results, or the contact form's existing visible states.

#### Scenario: Contact form failure still surfaces
- **WHEN** a visitor submits the contact form and the contact endpoint is unavailable
- **THEN** the form shows its existing error state and no contact field values are logged
