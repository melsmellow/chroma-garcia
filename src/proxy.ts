import { NextResponse, type NextRequest } from "next/server"

import {
  HEALTHY_TTL_MS,
  WAKING_TTL_MS,
  getCachedApiState,
  isFresh,
  markApiState,
  probeApi,
} from "@/lib/api-health"
import { shouldProbePath } from "@/lib/probe-paths"
import { resolveRequestId } from "@/lib/request-id"

/**
 * Cold-start gatekeeper plus request id.
 *
 * The backend (chroma-garcia-api on Fly.io) auto-suspends when idle and can
 * take several seconds to boot. Pages that fetch from it at render time
 * would hang until the fetch times out. The probe runs only for `/`,
 * `/artists`, `/gallery`, `/dashboard`, and their children:
 *
 *   - probe OK     -> request continues (trusted for HEALTHY_TTL_MS)
 *   - probe failed -> redirect to /waking-up (remembered for WAKING_TTL_MS)
 *
 * Every other matched request only receives an `x-request-id`. The matcher
 * skips Next static assets. `/waking-up` is not probed, so a down API cannot
 * redirect that page to itself.
 */

function continueWithId(requestId: string, requestHeaders: Headers) {
  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  response.headers.set("x-request-id", requestId)
  return response
}

function redirectWithId(url: URL, requestId: string) {
  const response = NextResponse.redirect(url)
  response.headers.set("x-request-id", requestId)
  return response
}

export async function proxy(request: NextRequest) {
  const requestId = resolveRequestId(request.headers.get("x-request-id"))
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-request-id", requestId)

  if (!shouldProbePath(request.nextUrl.pathname)) {
    return continueWithId(requestId, requestHeaders)
  }

  const state = getCachedApiState()

  if (state?.ok && isFresh(state, HEALTHY_TTL_MS)) {
    return continueWithId(requestId, requestHeaders)
  }

  if (state && !state.ok && isFresh(state, WAKING_TTL_MS)) {
    return redirectWithId(new URL("/waking-up", request.url), requestId)
  }

  const ok = await probeApi()
  markApiState(ok)

  if (!ok) {
    return redirectWithId(new URL("/waking-up", request.url), requestId)
  }

  return continueWithId(requestId, requestHeaders)
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
