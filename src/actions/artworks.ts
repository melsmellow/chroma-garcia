"use server";

import { unstable_rethrow } from "next/navigation";

import { apiClient, authenticatedApiClient } from "@/lib/api-client";
import {
  networkFailure,
  readApiResult,
  type ApiFieldErrors,
  type ApiResult,
} from "@/lib/api-error";

import type {
  Artwork,
  ArtworkPagination,
  PaginatedArtworksResponse,
} from "@/types/artworks";

import { Artist } from "./artists";

interface GetArtworksParams {
  page?: number;
  limit?: number;
  search?: string;
}

interface GetArtworksByArtistParams {
  page?: number;
  limit?: number;
}

export interface GetArtworkResponse {
  artwork: Artwork;
}

interface ArtworksByArtistResponse {
  artist: Artist;
  artworks: Artwork[];
  pagination: ArtworkPagination;
}

type ArtworkMutationResponse =
  | {
      success: true;
      message: string;
      artwork?: Artwork;
    }
  | {
      success: false;
      message: string;
      fields: ApiFieldErrors;
      status: number | null;
    };

function mutationFailure(
  status: number | null,
  message: string,
  fields: ApiFieldErrors = {},
): ArtworkMutationResponse {
  return { success: false, status, message, fields };
}

function caughtMutation(error: unknown, label: string) {
  unstable_rethrow(error);
  console.error(label, error);
  return mutationFailure(null, networkFailure().message);
}

/**
 * GET /api/artworks
 *
 * Public endpoint.
 */
export async function getArtworks({
  page = 1,
  limit = 10,
  search = "",
}: GetArtworksParams = {}): Promise<ApiResult<PaginatedArtworksResponse>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search.trim()) {
    params.set("search", search.trim());
  }

  try {
    const response = await apiClient(`/api/artworks?${params.toString()}`, {
      cache: "no-store",
    });

    return readApiResult<PaginatedArtworksResponse>(response);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get artworks error:", error);
    return { ok: false, ...networkFailure() };
  }
}

/**
 * GET /api/artworks/:slug
 *
 * Public endpoint.
 */
export async function getArtworkBySlug(
  slug: string,
): Promise<ApiResult<GetArtworkResponse>> {
  try {
    const response = await apiClient(`/api/artworks/${slug}`, {
      cache: "no-store",
    });

    const result = await readApiResult<GetArtworkResponse>(response);

    if (!result.ok) {
      return result;
    }

    if (!result.data.artwork) {
      return {
        ok: false,
        status: 404,
        message: "Artwork not found.",
        fields: {},
      };
    }

    return result;
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get artwork error:", error);
    return { ok: false, ...networkFailure() };
  }
}

/**
 * GET /api/artworks/artists/:slug/artworks
 *
 * Public endpoint.
 */
export async function getArtworksByArtistSlug(
  slug: string,
  { page = 1, limit = 10 }: GetArtworksByArtistParams = {},
): Promise<ApiResult<ArtworksByArtistResponse>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  try {
    const response = await apiClient(
      `/api/artworks/artists/${slug}/artworks?${params.toString()}`,
      {
        cache: "no-store",
      },
    );

    const result = await readApiResult<ArtworksByArtistResponse>(response);

    if (!result.ok) {
      return result;
    }

    if (!result.data.artist) {
      return {
        ok: false,
        status: 404,
        message: "Artist not found.",
        fields: {},
      };
    }

    return result;
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get artworks by artist error:", error);
    return { ok: false, ...networkFailure() };
  }
}

export interface GetFeaturedArtworksResponse {
  artworks: Artwork[];
}

/**
 * GET /api/artworks/featured
 *
 * Public endpoint.
 */
export async function getFeaturedArtworks(): Promise<
  ApiResult<GetFeaturedArtworksResponse>
> {
  try {
    const response = await apiClient("/api/artworks/featured", {
      cache: "no-store",
    });

    return readApiResult<GetFeaturedArtworksResponse>(response);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get featured artworks error:", error);
    return { ok: false, ...networkFailure() };
  }
}

/**
 * POST /api/admin/artworks
 *
 * Protected endpoint.
 */
export async function createArtwork(
  formData: FormData,
): Promise<ArtworkMutationResponse> {
  try {
    const response = await authenticatedApiClient("/api/admin/artworks", {
      method: "POST",
      body: formData,
    });

    const result = await readApiResult<{
      message?: string;
      artwork?: Artwork;
    }>(response);

    if (!result.ok) {
      return mutationFailure(result.status, result.message, result.fields);
    }

    return {
      success: true,
      message: result.data.message || "Artwork created successfully.",
      artwork: result.data.artwork,
    };
  } catch (error) {
    return caughtMutation(error, "Create artwork action error:");
  }
}

/**
 * PATCH /api/admin/artworks/:id
 *
 * Protected endpoint.
 */
export async function updateArtwork(
  id: string,
  formData: FormData,
): Promise<ArtworkMutationResponse> {
  try {
    const response = await authenticatedApiClient(`/api/admin/artworks/${id}`, {
      method: "PATCH",
      body: formData,
    });

    const result = await readApiResult<{
      message?: string;
      artwork?: Artwork;
    }>(response);

    if (!result.ok) {
      return mutationFailure(result.status, result.message, result.fields);
    }

    return {
      success: true,
      message: result.data.message || "Artwork updated successfully.",
      artwork: result.data.artwork,
    };
  } catch (error) {
    return caughtMutation(error, "Update artwork action error:");
  }
}

/**
 * DELETE /api/admin/artworks/:id
 *
 * Protected endpoint.
 */
export async function deleteArtwork(
  id: string,
): Promise<ArtworkMutationResponse> {
  try {
    const response = await authenticatedApiClient(`/api/admin/artworks/${id}`, {
      method: "DELETE",
      cache: "no-store",
    });

    const result = await readApiResult<{ message?: string }>(response);

    if (!result.ok) {
      return mutationFailure(result.status, result.message, result.fields);
    }

    return {
      success: true,
      message: result.data.message || "Artwork deleted successfully.",
    };
  } catch (error) {
    return caughtMutation(error, "Delete artwork action error:");
  }
}
