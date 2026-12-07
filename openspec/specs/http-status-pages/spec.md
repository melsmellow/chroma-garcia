# http-status-pages Specification

## Purpose

Show a specific full-page screen when a route cannot render its primary content because of an HTTP 4xx or 5xx failure, without sending the visitor to a generic error URL.

## Requirements

### Requirement: Page-level failure keeps the requested URL
When the request required to render a route's primary content fails with an HTTP status from 400 through 599, other than 401, the system SHALL replace that content with a full-page screen for that status. The browser address SHALL remain the URL the visitor requested.

#### Scenario: Server failure on an artwork URL
- **WHEN** a visitor opens an artwork URL and the artwork request fails with status 500
- **THEN** the page shows the 500 screen and the address bar still shows the artwork URL

#### Scenario: Missing artwork
- **WHEN** a visitor opens an artwork URL and the artwork request fails with status 404
- **THEN** the page shows the 404 screen and the address bar still shows the artwork URL

### Requirement: Unknown routes show 404
The system SHALL show the 404 screen when a visitor opens a URL that matches no route.

#### Scenario: Unknown public URL
- **WHEN** a visitor opens a public URL that matches no page
- **THEN** the system shows the 404 screen

### Requirement: A non-404 failure is not shown as missing
The system SHALL use the 404 screen only when the route does not exist or the requested resource is reported missing. Any other page-level 4xx or 5xx status MUST NOT be presented as a 404.

#### Scenario: Bad gateway on an artist URL
- **WHEN** the primary request for an existing artist URL fails with status 502
- **THEN** the system shows the 502 screen and does not show the 404 screen

### Requirement: Common client-error screens are distinct
For a page-level failure with status 400, 403, 404, 408, 409, or 429, the system SHALL show that status code, a title and explanation specific to that status, and a recovery action. The 404 recovery action SHALL include a way to a known page.

#### Scenario: Missing page offers a known destination
- **WHEN** the 404 screen is shown
- **THEN** the visitor can leave it for a known page such as the home page

#### Scenario: Forbidden primary load
- **WHEN** a page-level request returns status 403
- **THEN** the screen shows 403, explains that the visitor cannot view the content, and offers a way to a permitted page

#### Scenario: Too many requests
- **WHEN** a page-level request returns status 429
- **THEN** the screen shows 429 and explains that the visitor should wait before trying again

#### Scenario: Bad request, timeout, and conflict
- **WHEN** a page-level request returns status 400, 408, or 409
- **THEN** the screen shows that status code and an explanation specific to it

### Requirement: Common server-error screens offer retry
For a page-level failure with status 500, 502, 503, or 504, the system SHALL show that status code, a title and explanation specific to that status, and a retry action.

#### Scenario: Each server status is named
- **WHEN** a page-level request returns status 500, 502, 503, or 504
- **THEN** the screen shows that status code and an explanation specific to it
- **AND** the visitor can retry loading the same URL

### Requirement: Unlisted statuses use a class fallback
A page-level status from 400 through 499 other than 400, 403, 404, 408, 409, and 429 SHALL use the client-error fallback. A page-level status from 500 through 599 other than 500, 502, 503, and 504 SHALL use the server-error fallback. The screen MUST show the numeric status. The server-error fallback MUST offer retry.

#### Scenario: Unlisted client error
- **WHEN** a page-level load fails with status 418
- **THEN** the screen shows 418 and the client-error fallback explanation

#### Scenario: Unlisted server error
- **WHEN** a page-level load fails with status 507
- **THEN** the screen shows 507, the server-error fallback explanation, and a retry action

### Requirement: Unexpected render failure shows the 500 screen
When a page fails while rendering and no HTTP status was reported, the system SHALL show the 500 screen with a retry action. A failure of the root layout SHALL show a 500 screen that does not depend on the failed layout.

#### Scenario: Render exception
- **WHEN** a page throws while rendering and the failure has no HTTP status
- **THEN** the visitor sees the 500 screen and can retry

#### Scenario: Root layout failure
- **WHEN** the root layout fails to render
- **THEN** the visitor sees a 500 screen that still offers retry

### Requirement: Document status for missing and forbidden pages
The system SHALL use the framework missing-page and forbidden-page mechanisms for page-level 404 and 403 results. A non-streamed response SHALL be status 404 or 403 respectively. The visitor SHALL still see the matching screen when a streamed response is status 200.

#### Scenario: Missing resource status
- **WHEN** an artist URL's primary request returns 404 and the response is not streamed
- **THEN** the document response status is 404 and the visitor sees the 404 screen

#### Scenario: Streamed missing resource
- **WHEN** an artist URL's primary request returns 404 and the framework streams the response
- **THEN** the visitor sees the 404 screen

#### Scenario: Forbidden status
- **WHEN** a page-level request returns 403 and the response is not streamed
- **THEN** the document response status is 403 and the visitor sees the 403 screen

### Requirement: Session loss still opens login
A protected page opened without a session, and an authenticated API request that returns 401, SHALL send the visitor to the login page. The system MUST NOT show a 401 error screen for those cases.

#### Scenario: Dashboard without a session
- **WHEN** a visitor opens a dashboard URL without a session
- **THEN** the visitor is sent to the login page

#### Scenario: Expired access token
- **WHEN** an authenticated API request returns 401
- **THEN** the visitor is sent to the login page and does not see a 401 error screen

### Requirement: Health-probe failure still opens the wake-up page
When the health probe reports that the API is unavailable before a gated route is served, the system SHALL redirect to the existing wake-up page. That redirect MUST NOT be replaced by the 503 screen. A later page-level response of 503 SHALL show the 503 screen.

#### Scenario: Probe fails
- **WHEN** the health probe reports the API is unavailable for a gated route
- **THEN** the visitor is redirected to the wake-up page

#### Scenario: Request returns 503 after entry
- **WHEN** a page-level request returns 503 after the visitor was allowed through
- **THEN** the page shows the 503 screen
