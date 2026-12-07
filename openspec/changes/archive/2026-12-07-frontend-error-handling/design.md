# Design

## Context

See proposal.md for why this change exists. Requirements are in `specs/http-status-pages/spec.md` and `specs/inline-request-errors/spec.md`.

This is a Next.js 16 App Router frontend. There is no `not-found`, `forbidden`, `error`, or `global-error` file. Public artist and artwork pages catch every failed load and call `notFound()`, so a 502 is shown as a missing page. `getArtistBySlug` returns `null` for every non-OK response, and the edit page treats that as missing. Server actions throw `new Error(message)` or return `{ success: false, message }`, which drops the HTTP status. Admin forms surface save failures only through a toast. `useTableControl` and the gallery "load more" handlers log failures and leave the previous data in place with no error the visitor can see.

Two redirects are already correct and stay: `authenticatedApiClient` sends a missing session or a 401 to `/login`, and `src/proxy.ts` sends a failed health probe to `/waking-up`.

Next.js 16 constraints that shape the approach:

- `notFound()` and `forbidden()` are the supported ways to answer 404 and 403. `forbidden()` requires `experimental.authInterrupts`.
- For a streamed response, a `notFound()` UI can still be delivered with status 200. The spec allows that as long as the screen is the 404 screen; a non-streamed response must be 404 or 403.
- `error.tsx` receives a production server error whose message is generic and whose `digest` is a hash. It cannot be relied on to tell 500 from 502. Known statuses have to be handled before anything is thrown.
- `error.tsx` does not wrap the layout in its own segment. `global-error.tsx` replaces the root layout and must render its own `<html>` and `<body>`. Retry is `unstable_retry()`.
- `redirect()`, `notFound()`, and `forbidden()` throw. A `catch` that returns `{ success: false }` will swallow a login redirect unless that control-flow error is rethrown.

## Goals / Non-Goals

**Goals:**

- One status screen, with copy chosen by the numeric code, rendered in the current route.
- Call sites declare whether a failure is page-level or inline. The status code alone does not choose.
- Preserve status, message, and field detail from the API body through that choice.
- Real 404 and 403 responses where the framework can set them.

**Non-Goals:**

- A route file or redirect target for every code from 400 to 599.
- Replacing `/login` with a 401 screen, or replacing `/waking-up` with the 503 screen.
- Changing the API's error JSON. The UI reads `message` and a field map when the body has one.
- Adding an error-reporting service.
- Changing pages that do not fetch the API (about, events, outreach) beyond the shared unmatched-route screen.

## Decisions

### 1. The caller chooses page-level or inline

A 400, 422, or 500 on a form stays on the form. The same status on the request that a route needs for its primary content renders the status screen. A helper cannot infer this from the status.

Page-level call sites: public artist page, public artwork page, dashboard edit pages when the record cannot be loaded, and an unmatched URL. Inline call sites: artist form, artwork form, contact form, login, delete mutations, dashboard tables, gallery and artist "load more", and the homepage featured-artwork request.

Alternative considered: any 4xx or 5xx navigates to a status page. That is the behavior this change exists to avoid. Alternative considered: any thrown error hits `error.tsx`. That collapses every status into one production message and would also catch form failures if those were thrown during render.

### 2. Render the status screen in the page; do not throw known HTTP errors

Add `HttpErrorScreen`, a presentational component that takes a status and optional retry handler. A small catalog maps:

- 400, 403, 404, 408, 409, 429 to their own title and explanation
- 500, 502, 503, 504 to their own title and explanation, with retry
- any other 4xx to a client-error fallback that still shows the code
- any other 5xx to a server-error fallback that still shows the code and offers retry

404 recovery includes a link to a known page (home on public screens, dashboard home on dashboard screens). 403 explains that the content is not available to this visitor and links to a permitted page. Copy uses the existing display and mono label styles.

Convention files render that component:

- `src/app/not-found.tsx` for a URL that matches no route, inside the root layout
- `src/app/(public)/not-found.tsx` so a missing artist or artwork keeps the public navbar and footer
- `src/app/dashboard/not-found.tsx` so a missing dashboard record keeps the admin shell
- `forbidden.tsx` in `(public)` and `dashboard`
- `error.tsx` in `(public)` and `dashboard`, fixed to the 500 screen, calling `unstable_retry()`
- `src/app/global-error.tsx` for a root-layout failure, with its own document shell and the same 500 screen

Pages that already have a status render `HttpErrorScreen` directly for every page-level code other than 404 and 403. They call `notFound()` only for 404 and `forbidden()` only for 403. The address bar does not change, and nothing redirects to `/error` or `/500`.

Enable `experimental.authInterrupts` so `forbidden()` can render `forbidden.tsx` with a 403. Do not add `unauthorized.tsx`.

Alternative considered: `redirect('/error/502')`. Rejected because the requested URL must stay. Alternative considered: a custom `error.digest` such as `HTTP_502`. Rejected because production digests are hashes and are not a stable channel for the status.

### 3. Return a typed failure instead of a bare Error

Add a shared parser for a non-OK response body:

- `status` from the response
- `message` from a string `message` property, otherwise a short fallback
- `fieldErrors` from a map at `errors`, `fieldErrors`, or `details`, where each value is a string or a list of strings. The first string is the field message. Absent or unrecognized maps yield no field errors.

Page-level reads return `{ ok: true, data } | { ok: false, status, message }`. The page branches. It does not `catch` and call `notFound()`.

Mutations keep returning `{ success, message }` and add optional `fieldErrors`. They must not throw for an HTTP error body. `getArtistBySlug` stops turning every non-OK response into `null`.

Any `catch` around `authenticatedApiClient`, `notFound()`, or `forbidden()` rethrows Next.js control-flow errors (`unstable_rethrow`) before it logs or returns a failure. That preserves the existing 401 redirect to `/login`.

A 401 on the public client also redirects to `/login` rather than rendering a 401 screen. There is no 401 page.

Alternative considered: keep throwing `Error` and attach `status` on the instance. Server-action and server-component serialization makes that unreliable, and the current form hooks already expect a result object.

### 4. Inline UI stays on the surface that failed

- Artist and artwork forms show a form-level message and, when present, a message under each named field. Submitted values stay in the controlled inputs. Password values are not retained; these two forms have none. A form failure is not also toasted.
- Login keeps its current inline message for a rejected sign-in and for an unexpected sign-in failure. It does not navigate to a status screen.
- Contact keeps the visitor on the form and shows the response message when there is one, otherwise a short delivery-failed message.
- Delete keeps the toast on the current dashboard view and uses the response message.
- `useTableControl` stores the failure and exposes retry. The artist and artwork tables render that error in the table region. The URL does not change.
- Gallery and artist "load more" show an error in that region and leave the items already loaded.
- The homepage featured-artwork request stays in its current `catch`. A failure there does not replace the homepage.

### 5. Wake-up and session redirects are untouched

`src/proxy.ts` is not changed. A 503 returned by a page-level fetch after the visitor was allowed through renders the 503 screen in that page. It does not redirect to `/waking-up`.

The dashboard layout's session check and `authenticatedApiClient`'s 401 redirect stay the way to reach `/login`.

## Risks / Trade-offs

- [Streamed `notFound()` can respond 200] → Use `notFound()` anyway so the non-streamed case is a real 404, and always show the 404 screen. Do not add a custom status workaround that redirects.
- [`authInterrupts` is experimental] → The flag is the documented Next.js 16 switch for `forbidden()`. If it cannot be enabled, render `HttpErrorScreen` with status 403 in the page and record that the document status could not be set. Do not invent a 403 redirect.
- [Existing `catch` blocks swallow `redirect()`] → Rethrow control-flow errors first in every action that wraps `authenticatedApiClient`.
- [Unknown field-error shape] → Form-level `message` still renders. Field messages appear only for the three map shapes above.
- [Root `not-found.tsx` has no public navbar] → Unmatched URLs do not enter `(public)`. The screen itself links home. Missing resources inside a matched public or dashboard route use the segment `not-found.tsx`, so that chrome remains.
- [Status screen inside a page returns 200 for 400/408/409/429/5xx] → The spec requires the screen and the URL, and requires a real document status only for 404 and 403. Accept 200 for the other codes rather than redirecting to force a status.

## Migration Plan

Frontend only. No data migration and no API change.

1. Add the screen, catalog, parser, and convention files.
2. Switch page-level reads and inline call sites onto the typed failure.
3. Confirm 404, 403, a non-404 page failure, a form 400, a table failure, and a load-more failure against the specs.

Rollback is reverting the change. The API does not gain a dependency on the new parser.

## Open Questions

None. The field-map keys and the choice to keep 401 on `/login` are decided above.
