import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { markLogged } from "@/lib/logged-error";
import { currentRequestId, endpointPath, log } from "@/lib/logger";

const API_URL = process.env.API_URL;

export async function performApiRequest(
  url: string,
  options: RequestInit = {},
  accessToken?: string,
): Promise<Response> {
  const headers = new Headers(options.headers);
  const requestId = await currentRequestId();

  headers.set("x-request-id", requestId);

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const method = (options.method || "GET").toUpperCase();
  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (error) {
    log({
      level: "error",
      source: "server",
      event: "api.request.failed",
      message: "Upstream API request failed",
      requestId,
      method,
      endpoint: endpointPath(url),
      errorName: error instanceof Error ? error.name : "Error",
      errorMessage: error instanceof Error ? error.message : "Network failure",
    });

    throw markLogged(error);
  }

  if (!response.ok) {
    log({
      level: response.status >= 500 ? "error" : "warn",
      source: "server",
      event: "api.request.failed",
      message: "Upstream API request failed",
      requestId,
      method,
      endpoint: endpointPath(url),
      status: response.status,
    });
  }

  return response;
}

async function request(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
) {
  return performApiRequest(`${API_URL ?? ""}${path}`, options, accessToken);
}

/**
 * Public API request.
 *
 * Does not check or require a NextAuth session.
 */
export async function apiClient(path: string, options: RequestInit = {}) {
  return request(path, options);
}

/**
 * Authenticated API request.
 *
 * Requires a valid NextAuth session and attaches
 * the backend access token.
 */
export async function authenticatedApiClient(
  path: string,
  options: RequestInit = {},
) {
  const session = await auth();

  if (!session?.accessToken) {
    redirect("/login");
  }

  const response = await request(path, options, session.accessToken);

  if (response.status === 401) {
    redirect("/login");
  }

  return response;
}
