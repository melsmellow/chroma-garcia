# inline-request-errors Specification

## Purpose

Keep recoverable request failures in the view the visitor is already using, with the server's message and field detail, instead of replacing that view with an HTTP status screen.

## Requirements

### Requirement: Form submission errors stay on the form
When a form submission fails with a client or server error, the system SHALL keep the visitor on that form and SHALL show the failure there. The system MUST NOT replace the form with a full-page HTTP status screen and MUST NOT navigate to another URL because of that failure.

#### Scenario: Artwork save is rejected
- **WHEN** a visitor submits the artwork form and the request returns status 400 or 422
- **THEN** the visitor remains on the artwork form and sees the failure message on that form

#### Scenario: Artist save fails on the server
- **WHEN** a visitor submits the artist form and the request returns status 500
- **THEN** the visitor remains on the artist form and sees the failure message on that form

#### Scenario: Contact form cannot be delivered
- **WHEN** a visitor submits the contact form and the request fails
- **THEN** the visitor remains on the contact form and sees an error on that form

### Requirement: Field errors attach to the rejected fields
When a form submission fails with field-level detail, the system SHALL show each field message on that field and SHALL keep the values the visitor entered, except password fields. A form-level message SHALL still be shown when the response has a message and no field map.

#### Scenario: One invalid field
- **WHEN** a form submission is rejected and the response names a field and a message for it
- **THEN** that field shows the message and the visitor's other entered values remain

#### Scenario: Message without a field map
- **WHEN** a form submission is rejected with a message and no field-level detail
- **THEN** the form shows that message

### Requirement: Login credential failure stays on login
When sign-in fails because the credentials are rejected, the system SHALL keep the visitor on the login form and SHALL show an error there. The system MUST NOT show a 401 status screen for a rejected password or email.

#### Scenario: Wrong password
- **WHEN** a visitor submits the login form and the credentials are rejected
- **THEN** the visitor remains on the login form and sees an error explaining that the email or password is invalid

#### Scenario: Sign-in request fails unexpectedly
- **WHEN** a visitor submits the login form and the sign-in request fails before a credential decision
- **THEN** the visitor remains on the login form and sees an error asking them to try again

### Requirement: Mutations without a form use a non-navigating notice
When a delete or other mutation is started from a list or dialog and fails, the system SHALL show the failure in a notice on the current view and SHALL leave the visitor on that view. The notice SHALL include the response message when one is present.

#### Scenario: Artist delete is rejected
- **WHEN** a visitor confirms deleting an artist and the request fails
- **THEN** the visitor stays on the current dashboard view and sees a notice with the failure message

#### Scenario: Artwork delete is rejected
- **WHEN** a visitor confirms deleting an artwork and the request fails
- **THEN** the visitor stays on the current dashboard view and sees a notice with the failure message

### Requirement: Dashboard table failures stay in the table
When a dashboard table request fails, the system SHALL show an error in the table region and SHALL keep the visitor on the dashboard page. The system MUST NOT replace the dashboard with a full-page HTTP status screen for that table request.

#### Scenario: Artist table request fails
- **WHEN** the artist table request fails while the visitor is on the artists dashboard
- **THEN** the artists dashboard remains open and the table region shows an error

#### Scenario: Retry after a table failure
- **WHEN** the table region is showing a request error and the visitor retries
- **THEN** the system requests the table data again without changing the URL

### Requirement: Incremental loads report errors in their region
When a request loads an additional page of results inside an already rendered page and that request fails, the system SHALL show the error in that region and SHALL keep the results already shown. The system MUST NOT replace the page with an HTTP status screen.

#### Scenario: Gallery load-more fails
- **WHEN** the gallery is already showing artworks and a request for the next page fails
- **THEN** the artworks already shown remain and the gallery shows an error for the failed request

#### Scenario: Artist gallery load-more fails
- **WHEN** an artist page is already showing that artist's works and a request for the next page fails
- **THEN** the works already shown remain and that gallery shows an error for the failed request

### Requirement: Optional homepage content does not blank the page
When the homepage's featured-artwork request fails, the system SHALL still render the rest of the homepage. It MUST NOT replace the homepage with an HTTP status screen because that request failed.

#### Scenario: Featured artworks are unavailable
- **WHEN** the homepage featured-artwork request fails
- **THEN** the homepage still renders its other sections

### Requirement: Inline errors do not claim a different status
An inline error SHALL present the failure that occurred. A failed form, mutation, table, or incremental request MUST NOT be described as a missing page unless the response status is 404.

#### Scenario: Save conflict is not a missing page
- **WHEN** a form submission returns status 409
- **THEN** the form shows the conflict failure and does not show the 404 screen
