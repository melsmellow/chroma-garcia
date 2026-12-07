# Tasks

## 1. Shared status screen and response parsing

- [x] 1.1 Add a status catalog that maps 400, 403, 404, 408, 409, 429, 500, 502, 503, and 504 to distinct titles and explanations, with a 4xx fallback and a 5xx fallback that still include the numeric code, and a recovery of "known page" or "retry" as specified. Verify with a Node test run by `node --import tsx --test` that each listed code has its own explanation, 418 uses the client fallback and shows 418, 507 uses the server fallback and offers retry, and 404's recovery includes a known page.
- [x] 1.2 Add a response parser that reads `status`, a string `message`, and field messages from a map at `errors`, `fieldErrors`, or `details` (string or string-list values). Verify with the same test runner that a message-only body, each map shape, a list value, an empty body, and an unrecognized body produce the expected message and field map.
- [x] 1.3 Add `HttpErrorScreen` that renders the catalog entry, the numeric status, and either a known-page link or a retry control. Verify `npx tsc --noEmit` passes and the screen component takes its copy from the catalog rather than hard-coding one status.

## 2. Route conventions

- [x] 2.1 Enable `experimental.authInterrupts` in `next.config.ts`. Verify the flag is present and `npx tsc --noEmit` still passes.
- [x] 2.2 Add `not-found.tsx` at `src/app`, `src/app/(public)`, and `src/app/dashboard`, each rendering the 404 screen. Verify a missing public resource can keep the public layout, a missing dashboard record can keep the admin shell, and an unmatched URL still shows the 404 screen inside the root layout.
- [x] 2.3 Add `forbidden.tsx` under `src/app/(public)` and `src/app/dashboard`, each rendering the 403 screen. Verify both files render that screen and no `unauthorized.tsx` is added.
- [x] 2.4 Add `error.tsx` at `src/app`, `src/app/(public)`, and `src/app/dashboard`, plus `src/app/global-error.tsx`. Each shows the 500 screen and calls `unstable_retry()`. `global-error.tsx` renders its own `<html>` and `<body>`. Verify those props and tags by inspection and `npx tsc --noEmit`.

## 3. Page-level loads

- [x] 3.1 Add a pure helper that maps a page-level status to `not-found` (404), `forbidden` (403), `login` (401), or `screen` (every other 4xx/5xx). Verify with `node --import tsx --test` that 404, 403, 401, 400, 422, 500, and 502 map as specified.
- [x] 3.2 Change public artist and artwork loads, dashboard artist and artwork edit loads, and dashboard stats to return `{ ok: true, data } | { ok: false, status, message }` instead of throwing away the status or collapsing every failure to `null`. Rethrow Next.js control-flow errors with `unstable_rethrow` before handling a failure. Verify `npx tsc --noEmit` passes and a 401 from `authenticatedApiClient` still redirects to `/login` (the redirect is not caught and turned into a status screen).
- [x] 3.3 Branch those pages on the helper: `notFound()` only for 404, `forbidden()` only for 403, and `HttpErrorScreen` in the current route for every other page-level status. On the artwork edit page, a failed artist-list load that the form cannot render follows the same branch. Verify the artist and artwork pages no longer call `notFound()` from a bare `catch`, and a non-404 failure does not change the URL.
- [x] 3.4 Leave `src/proxy.ts` unchanged. Verify `git diff -- src/proxy.ts` is empty.

## 4. Inline failures

- [x] 4.1 Return `{ success, message, fieldErrors? }` from artist and artwork create, update, and delete actions, using the shared parser. Rethrow control-flow errors before returning a failure. Verify a rejected mutation result can carry a field map, and a thrown redirect is not converted into `{ success: false }`.
- [x] 4.2 Show artist and artwork save failures on the form: a form-level message always, and a message on each named field when `fieldErrors` is present. Keep the entered non-password values. Do not toast a form failure. Verify a 400 or 422 save stays on the form URL and shows the message there, and a 500 save does the same.
- [x] 4.3 Keep login credential rejection and an unexpected sign-in failure on the login form. Keep a failed contact submit on the contact form, showing the response message when present and a short delivery-failed message otherwise. Verify neither form navigates to a status screen.
- [x] 4.4 Show delete failures in the existing toast on the current dashboard view, using the response message. Store a table-request failure in `useTableControl`, render it in the artist and artwork table regions, and retry without changing the URL. Show gallery and artist "load more" failures in that region while keeping items already loaded. Leave the homepage featured-artwork `catch` in place so the rest of the homepage still renders. Verify each of those failures leaves the current URL unchanged and does not render `HttpErrorScreen`.

## 5. Integration

- [x] 5.1 Run `node --import tsx --test` and `npx tsc --noEmit`. Verify both pass.
- [ ] 5.2 With the app running, confirm an unknown URL shows the 404 screen, an artwork or artist 404 shows the 404 screen on that URL, a page-level 500 or 502 shows that status's screen on that URL rather than the 404 screen, a form rejection stays on the form, a table failure stays in the table, and a load-more failure keeps the items already shown. Verify a missing session still lands on `/login` and a failed health probe still lands on `/waking-up`.
