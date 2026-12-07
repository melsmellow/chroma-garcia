"use server";

import { authenticatedApiClient } from "@/lib/api-client";
import { toApiResult, type ApiResult } from "@/lib/api-failure";

export interface DashboardStats {
  artists: number;
  artworks: number;
  events: number;
  outreach: number;
}

export interface GetDashboardStatsResponse {
  stats: DashboardStats;
}

/**
 * GET /api/admin/dashboard/stats
 *
 * Protected endpoint.
 */
export async function getDashboardStats(): Promise<
  ApiResult<GetDashboardStatsResponse>
> {
  const response = await authenticatedApiClient("/api/admin/dashboard/stats", {
    cache: "no-store",
  });

  return toApiResult<GetDashboardStatsResponse>(response);
}
