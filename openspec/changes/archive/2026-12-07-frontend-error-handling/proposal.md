# Proposal

## Why

The frontend has no status-specific error screens, and several pages treat every failed load as a missing page. A server failure on an artist or artwork URL calls `notFound()`, so a 500 looks like a 404. Forms, login, and dashboard mutations already keep their messages on the current screen, and that split must stay: a validation or save failure is not a reason to leave the page.

## What Changes

- Show a specific full-page screen for page-level HTTP 4xx and 5xx failures. "4.x.x" and "5.x.x" mean those HTTP status classes. Each common status gets its own title, explanation, and recovery action. Any other code in the class uses a fallback screen that still shows the numeric status.
- Page-level means the request that the current route needs in order to render its primary content (an artist page, an artwork page, an unknown URL, or an uncaught render failure). The screen replaces that content. It does not change the browser to a generic `/error` URL.
- Keep recoverable failures on the current screen: form and field validation, login credential failure, create/update/delete results, dashboard table loads, and "load more" requests. Show the server message on the form, on the field, in a toast, or in that region.
- Stop mapping every thrown load error to 404. Use 404 only when the resource or route is actually missing.
- Leave two existing redirects alone: a missing or expired session still goes to `/login`, and a failed backend health probe still goes to `/waking-up`.

## Capabilities

### New Capabilities

- `http-status-pages`: Full-page screens for page-level HTTP 4xx and 5xx failures, including which status uses which screen and which existing redirects stay in place.
- `inline-request-errors`: How form, field, authentication-credential, mutation, and secondary-fetch failures are shown without leaving the current view.

### Modified Capabilities

- None. The project has no existing specs.

## Impact

- Public and dashboard App Router boundaries: new `not-found`, `forbidden`, `error`, and `global-error` UI, plus a shared status screen for codes Next.js does not map to a file convention (400, 408, 409, 429, 500, 502, 503, 504, and class fallbacks).
- Server actions and pages that fetch artists, artworks, and dashboard data. Today `getArtworkBySlug` and `getArtworksByArtistSlug` failures drop the HTTP status, and the slug pages call `notFound()` for any error.
- `authenticatedApiClient` (401 → `/login`) and `src/proxy.ts` (health probe → `/waking-up`) stay as they are.
- Admin artist and artwork forms, the login form, the contact form, delete actions, `useTableControl`, and gallery/artist "load more" handlers. Their failure UI stays inline; messages should carry the API's status and field detail instead of a generic throw.
- `next.config.ts` may enable `experimental.authInterrupts` so Next.js 16 can render `forbidden.tsx` with a real 403 status. No new application dependency.
