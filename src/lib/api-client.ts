import { auth } from "@/auth";
import { redirect } from "next/navigation";

const API_URL = process.env.API_URL;

async function request(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
) {
  const headers = new Headers(options.headers);

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  return response;
}

/**
 * Public API request.
 *
 * Does not check or require a NextAuth session.
 */
export async function apiClient(
  path: string,
  options: RequestInit = {},
) {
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

  const response = await request(
    path,
    options,
    session.accessToken,
  );

  if (response.status === 401) {
    redirect("/login");
  }

  return response;
}