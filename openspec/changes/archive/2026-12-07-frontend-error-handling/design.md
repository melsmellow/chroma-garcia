# Design

## Context

See proposal.md for why. Reads and writes go through `apiClient` and `authenticatedApiClient`. Authenticated 401 already redirects to `/login`. The health proxy already sends a failed probe to `/waking-up`. Actions keep only `message` and throw, or return `null`, so pages cannot tell 404 from 500. `notFound()` is used for every caught artist or artwork load. Artist and artwork forms report failure only with a toast. Next.js 16 `error.tsx` receives `unstable_retry`, and a server error's `message` is redacted in production, so the boundary cannot be the place that chooses 4xx versus 5xx copy.

## Goals / Non-Goals

**Goals:**

- One classified result for API reads and writes: status, message, and field messages.
- Page-level failures render a shared status screen inside the current layout, on the same URL.
- Form failures render on the form. Secondary failures render a message in the current view.

**Non-Goals:**

- Changing the Express API, the health proxy, or the login redirect.
- Adding a test framework. The repo has lint and the app, not a unit-test runner.
- Building `/api/contact`, or moving events and outreach off mock data.
- Using the experimental `forbidden()` and `unauthorized()` file conventions. They cannot carry per-status copy, and 401 already has a redirect.

## Decisions

### 1. Classify the response in one helper

Add a server-side helper that reads a `Response` once and returns `{ status, message, fields }`.

- `message` is the string `message` on the JSON body. Otherwise a short generic sentence. Never the raw body.
- `fields` is a map of field name to one string. Accept either shape, because this repo does not own the API error body:
  - `errors` as an object whose values are strings or string arrays (arrays joined with a space)
  - `errors` as an array of `{ message, path | field | param }` where `path` may be a string or an array (use the last segment)
- Non-JSON bodies and failed `fetch` calls produce `status: null`, the generic message, and no fields.
- 401 handling inside `authenticatedApiClient` stays first. The helper is only reached when the action still has a response.

Reads return `{ ok: true, data } | { ok: false, status, message, fields }` instead of throwing for an HTTP failure. Writes keep `{ success, message }` and add `fields`. Callers that still need a thrown error for a programming bug can throw; expected HTTP failures do not.

Alternative considered: throw an `ApiRequestError` and catch it in each page. That preserves status only while every caller remembers to catch it. A result type makes the forgotten case a type error.

### 2. Render status screens in the page, not in the error boundary

For a primary request:

- `status === 404` renders `HttpStatusScreen` with status 404 inside the page. Do not call `notFound()` for a missing resource. The public and dashboard `loading.tsx` files sit above every page, and `notFound()` under that boundary stays on the loading spinner instead of the missing page.
- any other `ok: false` renders `HttpStatusScreen` in the page.
- `status === null` uses the server-failure screen and does not invent a code.
- Unmatched URLs still use `app/not-found.tsx`, which is outside that loading boundary and does show the missing page.

`HttpStatusScreen` takes `status: number | null` and `onRetry` only for the server-failure case (a link to the same path is enough on a server-rendered page; the client error boundary uses `unstable_retry`). Known copy:

| Status | Title | Explanation |
| --- | --- | --- |
| 400 | This request could not be accepted | The information sent was not valid. |
| 403 | You cannot view this | Your account does not have access to this page. |
| 404 | Page not found | That page or piece is not here. |
| 409 | This conflicts with existing data | What you asked for clashes with something already saved. |
| 422 | Some of this information is not valid | Check the details and try again. |
| 429 | Please wait a moment | Too many requests were sent. Try again shortly. |
| 500 | Something went wrong on our side | The page could not be loaded. Try again. |
| 502 | The gallery service did not respond | The connection to the gallery service failed. |
| 503 | The gallery service is unavailable | The gallery service cannot handle this request right now. |
| 504 | The gallery service took too long | The gallery service did not answer in time. |

Any other 4xx uses "This request was rejected" and shows the number. Any other 5xx uses "Something went wrong on our side" and shows the number. No status uses that same server title and shows no number. The screen never prints `error.stack` or the response text.

Place `not-found.tsx` in `app/(public)`, `app/dashboard`, and `app` so a missing resource keeps the public nav or the admin shell, and an unmatched URL still has the public nav and footer. `error.tsx` in the public group, the dashboard, and `global-error.tsx` at the root cover unexpected throws with the server-failure copy. Those boundaries are not given an HTTP status.

Primary requests are the ones the page cannot render without: artist list, artist by slug, gallery's first artwork page and artist list, artwork by slug, dashboard stats, and both loads on the artwork edit page (the artwork and the artist options). Featured works on the home page, gallery "load more", and dashboard table refreshes are secondary: keep the page and show `message` in that region.

Alternative considered: redirect to `/error/[status]`. That changes the URL, which the spec forbids.

### 3. Field errors live in the form state

`useArtist` and `useArtwork` hold `formError: string | null` and `fieldErrors: Record<string, string>`. Submit clears both, then on `success: false` sets them from the action. `handleChange` deletes the key for the field that changed. The forms set `aria-invalid` and `aria-describedby` and render the field message under the input. Unknown keys are appended to the form-level message.

The artwork image checks that currently toast ("image required", "not an image") set `formError` and return before `fetch`. Success toasts and the redirect to the list stay. Do not also toast a form error; the form is the message. Delete actions stay on toasts, because they are not form submissions.

Login and contact already have a form-level slot. They use the same rule: API `message` when present, otherwise a generic sentence, and field messages when the body has them. Login's existing "Invalid email or password." remains the message when the credentials provider rejects the sign-in without a body.

Artist fields: `name`, `slug`, `artStyle`, `medium`, `bio`, `instagram`, `facebook`, `website`, `palette`, `portrait`. Artwork fields: `title`, `slug`, `artist`, `category`, `medium`, `year`, `dimensions`, `description`, `tags`, `palette`, `status`, `isFeatured`, `price`, `currency`, `image`.

### 4. `getArtistBySlug` must stop collapsing every failure to null

Today any non-OK response returns `null`, and the edit page calls `notFound()`. After this change, only status 404 does that. A 500 on edit shows the server-failure screen.

## Risks / Trade-offs

- [API uses a field shape the helper does not recognize] → The form still shows `message` or the generic sentence. Field messages appear once the body matches either accepted shape. No backend change is required for the page-level screens.
- [A caller is left on the old throw or null behavior] → Update every read caller in this change. TypeScript should fail a caller that still treats the new result as the old payload.
- [Status screen inside the page returns HTTP 200] → Acceptable. Next only attaches 404 via `notFound()`, and the visitor-facing requirement is the screen and the URL, not the document status of 403 or 500.
- [Public list pages currently throw and would hit `error.tsx`] → They must branch on the result so a known 4xx still gets its own copy.

## Migration Plan

Frontend-only. Ship the helper, the screens, and the caller updates together. Rollback is reverting the change. No data migration and no new environment variable.

## Open Questions

None. The two accepted `errors` shapes cover the contract this app can see without the API repo.
