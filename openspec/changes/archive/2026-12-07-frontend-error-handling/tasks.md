# Tasks

## 1. Classified API results

- [x] 1.1 Add a server helper that reads a response into `{ status, message, fields }`, accepting an `errors` object of strings or string arrays and an `errors` array of `{ message, path | field | param }`. Non-JSON and failed fetches yield `status: null`, a generic message, and no fields. Verify with `npx tsc --noEmit` and by tracing a sample object-shaped body, an array-shaped body, and a non-JSON body through the helper.
- [x] 1.2 Return that result from artist, artwork, and dashboard reads, and add `fields` to artist and artwork write results. Only HTTP 404 is a missing resource. Keep the authenticated 401 redirect in `authenticatedApiClient`. Verify with `npx tsc --noEmit` that every current caller uses the new result, and that a non-OK `getArtistBySlug` is no longer collapsed to `null`.

## 2. Status screens

- [x] 2.1 Add `HttpStatusScreen` with the copy table in design.md, the numeric status when known, a home link for 404 and other 4xx, and a same-page retry for 5xx and for no status. The screen must not render stack traces or raw bodies. Verify by rendering each known status, one unlisted 4xx, and a null status in the browser and checking title, explanation, status, and recovery action.
- [x] 2.2 Add `not-found.tsx` for the public group, the dashboard, and the app root, plus `error.tsx` for the public group and the dashboard and a root `global-error.tsx`. Error boundaries use `unstable_retry` and the server-failure copy. Verify an unmatched URL shows the missing page with site nav and a way home, and that `notFound()` inside the dashboard keeps the admin shell.

## 3. Page-level loads

- [ ] 3.1 On the public artist page, artwork page, artist list, gallery, both edit pages, the new artwork page, and the dashboard artist and artwork lists, render `HttpStatusScreen` for every primary failure, including 404 and a request that never returns a status. Do not call `notFound()` for those loads. Treat both loads on the artwork edit page as primary. Verify in the browser that an artist or artwork 500 stays on that URL and is not the missing page, and that a 404 is the missing page.
- [ ] 3.2 On the dashboard overview, render `HttpStatusScreen` when stats fail, and on the home page show a visible message when featured works fail while the rest of the page stays. Verify in the browser that a stats failure replaces the overview and a featured-works failure does not replace the home page.

## 4. Inline form errors

- [ ] 4.1 In `useArtist` and `useArtwork`, store `formError` and `fieldErrors`, clear them at the start of submit, drop a field's message when that field changes, and put unknown keys on the form-level message. Show messages under the matching inputs with `aria-invalid`. Move the artwork "image required" and "not an image" checks onto the form and do not send the save. Keep success toasts, and do not toast a form error. Verify in the browser: a 422 with a title or name message sits beside that field, an unknown key is in the form message, editing the field clears it, a 500 stays on the form, and creating an artwork with no image shows the form message without a request.
- [ ] 4.2 Use the same form-level rule on login and contact: show `message` when the body has one, otherwise a generic sentence, and show field messages when present. Keep "Invalid email or password." when the credentials provider rejects sign-in without a body. Verify a failed sign-in and a failed contact send stay on their forms and show one message.

## 5. Secondary request messages

- [ ] 5.1 When gallery load-more, the artist gallery load-more, or a dashboard table refresh fails, keep the content already shown and show the result message in that region. Verify in the browser that the existing works or rows remain and a message is visible.

## 6. Integration

- [ ] 6.1 Walk the boundaries together: page-level 500 versus 404, a form 422 versus a page-level 422, an authenticated 401 still redirecting to `/login`, and a failed health probe still redirecting to `/waking-up`. Verify with `npm run lint` and that walk in the browser.

## Workflow follow-up

- Archive the change after review, once the tasks above are done.
