# http-status-pages Specification

## Purpose

Show a status-specific full page when the content a route needs cannot be loaded, and reserve the missing-page screen for a route or resource that is actually missing.

## Requirements

### Requirement: Page-level HTTP failure shows a status screen
When the request a route needs in order to render its primary content returns an HTTP 4xx or 5xx status, or that request cannot be completed, the system SHALL replace that page content with a status screen and SHALL keep the requested URL.

#### Scenario: Server error on an artist URL
- **WHEN** the artist page's primary request returns 500
- **THEN** the visitor sees a server-failure screen on that same URL

#### Scenario: Client error on an artwork URL
- **WHEN** the artwork page's primary request returns 403
- **THEN** the visitor sees a client-error screen on that same URL

#### Scenario: Primary request cannot be completed
- **WHEN** the primary request fails before an HTTP status is available
- **THEN** the visitor sees the server-failure screen on that same URL and no invented status code

### Requirement: Missing page is only for a missing route or resource
The system SHALL show the missing-page screen only when the URL matches no route or the primary resource request returns 404. Any other 4xx, 5xx, or incomplete request MUST NOT use that screen.

#### Scenario: Resource is missing
- **WHEN** the artist or artwork primary request returns 404
- **THEN** the visitor sees the missing-page screen on that URL

#### Scenario: Server error is not a missing page
- **WHEN** the artist or artwork primary request returns 500
- **THEN** the visitor does not see the missing-page screen

#### Scenario: Unmatched URL
- **WHEN** the visitor opens a URL that matches no route
- **THEN** the visitor sees the missing-page screen

### Requirement: Known statuses use specific copy
For statuses 400, 403, 409, 422, 429, 500, 502, 503, and 504, the status screen SHALL show a title and explanation written for that status, plus the numeric status. Any other 4xx or 5xx SHALL show a fallback title for its class and the numeric status.

#### Scenario: Rate limit
- **WHEN** the primary request returns 429
- **THEN** the screen explains that the visitor should wait and shows 429

#### Scenario: Bad gateway
- **WHEN** the primary request returns 502
- **THEN** the screen explains a server failure and shows 502

#### Scenario: Unlisted client status
- **WHEN** the primary request returns a 4xx status other than 400, 403, 404, 409, 422, or 429
- **THEN** the screen uses the client-error fallback and shows that numeric status

### Requirement: Status screen offers a way forward
The missing-page screen SHALL link to a known page such as the home page. A server-failure screen SHALL offer a retry of the same page. Any other client-error screen SHALL link to a known page.

#### Scenario: Missing page recovery
- **WHEN** the missing-page screen is shown
- **THEN** the visitor can leave it for a known page

#### Scenario: Server failure recovery
- **WHEN** a server-failure screen is shown
- **THEN** the visitor can retry the same page

#### Scenario: Client error recovery
- **WHEN** a client-error screen other than the missing page is shown
- **THEN** the visitor can leave it for a known page

### Requirement: Status screen hides internal detail
The status screen MUST NOT show stack traces, raw API bodies, access tokens, or environment values.

#### Scenario: Failed response contains a stack
- **WHEN** a primary request fails and the response or thrown error includes a stack trace
- **THEN** the status screen does not display that stack trace

### Requirement: Auth and wake-up paths stay unchanged
A missing session, or a 401 from an authenticated API call, SHALL send the visitor to the login page. A failed health probe SHALL send the visitor to the waking-up page. Neither case SHALL render a status screen.

#### Scenario: Authenticated call returns 401
- **WHEN** an authenticated API call returns 401
- **THEN** the visitor is sent to the login page

#### Scenario: Health probe fails
- **WHEN** the health probe fails for a page that uses it
- **THEN** the visitor is sent to the waking-up page

### Requirement: Secondary request failures stay on the page
A failed request that is not required to render the page's primary content SHALL leave the current page in place and SHALL show a visible message. It MUST NOT replace the page with a status screen.

#### Scenario: Loading more gallery works fails
- **WHEN** a later page of gallery works fails to load
- **THEN** the works already shown stay on the page and a visible message is shown

#### Scenario: Featured works fail on the home page
- **WHEN** the home page's featured-works request fails
- **THEN** the rest of the home page stays visible and a visible message is shown

#### Scenario: Dashboard table refresh fails
- **WHEN** a dashboard table refresh fails
- **THEN** the table already shown stays in place and a visible message is shown
