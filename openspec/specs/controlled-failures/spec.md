# controlled-failures Specification

## Purpose

Provide development-only, reproducible failures so operators can prove log accuracy, request correlation, and dashboard counts without touching live user flows.

## Requirements

### Requirement: Faults stay closed by default
Fault routes and the fault page MUST respond as not found unless faults are explicitly enabled. Production MUST ignore that enablement.

#### Scenario: Flag disabled
- **WHEN** the fault flag is unset or disabled
- **THEN** fault routes and the fault page respond as not found and write no fault log

#### Scenario: Production
- **WHEN** the application environment is production
- **THEN** fault routes and the fault page respond as not found even if the fault flag is set

### Requirement: Fault catalog
Outside production, with faults enabled, the application MUST offer one reproducible scenario each for a browser error, an outbound API failure, a server-side exception, a validation error, and a simulated service failure.

#### Scenario: Scenario emits its log
- **WHEN** a tester invokes one enabled scenario
- **THEN** the application returns a request ID and writes the structured log defined for that scenario

#### Scenario: Full catalog
- **WHEN** a tester invokes each scenario once
- **THEN** each scenario writes a distinct structured log that names that scenario

### Requirement: Fault isolation
Requests that do not target a fault route MUST behave as they do when faults are disabled, including the contact form, login, health probe, and existing public pages.

#### Scenario: Contact form
- **WHEN** faults are enabled and a visitor submits the contact form
- **THEN** the form shows the same states it shows when faults are disabled

#### Scenario: Public page
- **WHEN** faults are enabled and a visitor opens an existing public page
- **THEN** that page responds as it does when faults are disabled

### Requirement: Synthetic data only
Fault scenarios MUST use synthetic inputs. They MUST NOT submit to the live contact or login flows and MUST NOT log personal data.

#### Scenario: API failure stays local
- **WHEN** a tester invokes the outbound API-failure scenario
- **THEN** the application does not call the live login or contact endpoints and the log has no password, token, name, email, or message

### Requirement: Controlled-request correlation
Every controlled test request MUST be traceable by the single request ID returned to the tester.

#### Scenario: Complete set
- **WHEN** a tester runs every fault scenario once and queries each returned request ID
- **THEN** every application log line for those requests carries that request ID, and none of the requests is missing its expected line

### Requirement: Accuracy bar
A fault run MUST pass only when every intentional test error has its expected structured log, required metadata is present on each applicable error log, and no forbidden secret or form field appears.

#### Scenario: Passing run
- **WHEN** the fault set has been ingested
- **THEN** each expected log is present with its required metadata, and a search of those logs finds no password, token, or contact-form contents
