# inline-form-errors Specification

## Purpose

Keep a failed form submission on that form, with the server's message and any field messages beside the inputs they belong to.

## Requirements

### Requirement: Form submission failure stays on the form
When creating or editing an artist, creating or editing an artwork, signing in, or sending the contact form fails, the system SHALL keep the visitor on that form with the values they entered. A 4xx or 5xx response from that submission MUST NOT replace the page with a status screen.

#### Scenario: Artist save returns 422
- **WHEN** the artist form is submitted and the API returns 422
- **THEN** the visitor remains on the artist form and the entered values are still there

#### Scenario: Artwork save returns 500
- **WHEN** the artwork form is submitted and the API returns 500
- **THEN** the visitor remains on the artwork form and does not see a status screen

#### Scenario: Login fails
- **WHEN** sign-in is rejected
- **THEN** the visitor remains on the login form

#### Scenario: Contact send fails
- **WHEN** the contact form submission fails
- **THEN** the visitor remains on the contact form

### Requirement: Form shows one server message
The form SHALL show one form-level message. When the API body includes a non-empty string `message`, that string SHALL be the message. Otherwise the form SHALL show a short generic failure message. The message MUST NOT include a stack trace, a raw response body, or a token.

#### Scenario: API sends a message
- **WHEN** a form submission fails and the body message is "Slug already exists"
- **THEN** the form shows "Slug already exists"

#### Scenario: API sends no message
- **WHEN** a form submission fails and the body has no usable message
- **THEN** the form shows a generic failure message

### Requirement: Field messages appear beside their fields
When a failed submission includes messages for known fields, the form SHALL show each message next to that field and mark the field invalid. A field key the form does not have SHALL be included in the form-level message instead of being dropped.

#### Scenario: Name is rejected
- **WHEN** the artist or artwork save fails with a message for the name or title field
- **THEN** that message is shown beside that field and the field is marked invalid

#### Scenario: Unknown field key
- **WHEN** the error includes a message for a field the form does not render
- **THEN** that message is shown in the form-level message

### Requirement: Editing clears the message for that field
When the visitor changes a field that is showing a message, that field's message SHALL disappear and the invalid mark SHALL clear. Starting a new submit SHALL clear the previous form-level message and every field message before the new result is shown.

#### Scenario: Visitor fixes a field
- **WHEN** a field is showing an error and the visitor changes its value
- **THEN** that field's error disappears

#### Scenario: Visitor submits again
- **WHEN** the visitor submits a form that is already showing errors
- **THEN** those errors are cleared before the new result is shown

### Requirement: Checks made before the request stay on the form
When the artwork form rejects a missing image or a file that is not an image, the system SHALL show that message on the form and MUST NOT send the save request.

#### Scenario: Create without an image
- **WHEN** the visitor submits a new artwork with no image
- **THEN** the form shows that an image is required and no save request is sent

#### Scenario: File is not an image
- **WHEN** the visitor selects a file that is not an image
- **THEN** the form shows that the file must be an image and no save request is sent

### Requirement: Success clears the error state
A successful artist save, artwork save, sign-in, or contact send SHALL clear any form-level and field messages from that form.

#### Scenario: Artist save succeeds after a failure
- **WHEN** an artist save succeeds after a previous failure on that form
- **THEN** the form error messages are gone
