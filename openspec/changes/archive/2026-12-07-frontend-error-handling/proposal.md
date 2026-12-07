# Proposal

## Why

Failed API loads and failed form saves are easy to misread. A server error on an artist or artwork URL is shown as a missing page, list and dashboard loads have no visitor-facing failure state, and artist and artwork forms only raise a toast, so a field problem is not shown next to the field. Visitors need a status-specific screen when the page itself cannot load, and they need to stay on the form when a save fails.

## What Changes

- Treat "4.x.x" and "5.x.x" as HTTP 4xx and 5xx. When the request that a route needs in order to render its primary content fails with one of those statuses, show a full-page screen for that class and, where the status is known, that status. The requested URL stays.
- Use a missing-page screen only when the route does not exist or the API reports that the resource is missing (404). Stop turning every caught load failure into that screen.
- Keep a failed form submission on the form. Show the server message on the form, and show field messages beside the inputs they belong to. Do not replace the form with a status screen.
- Leave these existing paths as they are: a missing session or a 401 from an authenticated API call still goes to `/login`, and a failed health probe still goes to `/waking-up`.

## Capabilities

### New Capabilities

- `http-status-pages`: Full-page screens for page-level HTTP 4xx and 5xx failures, with 404 reserved for a missing route or resource.
- `inline-form-errors`: Form-level and field-level messages for failed form submissions, kept on the form the visitor is using.

### Modified Capabilities

- None. The project has no existing specs.

## Impact

- Public and dashboard pages that load artists, artworks, or dashboard stats: `src/app/(public)/page.tsx`, `artists/page.tsx`, `artists/[slug]/page.tsx`, `gallery/page.tsx`, `gallery/[slug]/page.tsx`, `src/app/dashboard/page.tsx`, and the artist and artwork edit pages.
- Server actions and the API client: `src/actions/artists.ts`, `src/actions/artworks.ts`, `src/actions/dashboard.ts`, `src/lib/api-client.ts`. Callers need the HTTP status and any field messages, which those actions drop today.
- Forms: `ArtistForm` / `useArtist`, `ArtworkForm` / `useArtwork`, `login-form.tsx`, and `contact-form.tsx`.
- New route UI for unmatched URLs and unexpected render failures (`not-found`, `error`). Next.js 16 error boundaries use `unstable_retry`, not `reset`.
- No backend change. The frontend reads `message` and a field map when the API sends one. Events, outreach, and building `/api/contact` stay out of scope.
