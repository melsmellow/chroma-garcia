"use server";

import { unstable_rethrow } from "next/navigation";

import { authenticatedApiClient } from "@/lib/api-client";
import { networkFailure, readApiResult, type ApiResult } from "@/lib/api-error";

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
  try {
    const response = await authenticatedApiClient(
      "/api/admin/dashboard/stats",
      {
        cache: "no-store",
      },
    );

    return readApiResult<GetDashboardStatsResponse>(response);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get dashboard stats error:", error);
    return { ok: false, ...networkFailure() };
  }
}
