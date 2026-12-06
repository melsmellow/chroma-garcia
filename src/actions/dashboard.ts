"use server";

import { authenticatedApiClient } from "@/lib/api-client";
import { markLogged } from "@/lib/logged-error";

export interface DashboardStats {
  artists: number;
  artworks: number;
  events: number;
  outreach: number;
}

export interface GetDashboardStatsResponse {
  stats: DashboardStats;
}

interface ApiErrorResponse {
  message?: string;
}

function getErrorMessage(data: unknown): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  return "Something went wrong.";
}

/**
 * GET /api/admin/dashboard/stats
 *
 * Protected endpoint.
 */
export async function getDashboardStats(): Promise<GetDashboardStatsResponse> {
  const response = await authenticatedApiClient(
    "/api/admin/dashboard/stats",
    {
      cache: "no-store",
    },
  );

  const data: ApiErrorResponse | GetDashboardStatsResponse =
    await response.json();

  if (!response.ok) {
    throw markLogged(new Error(getErrorMessage(data)));
  }

  return data as GetDashboardStatsResponse;
}
