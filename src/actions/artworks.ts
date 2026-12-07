"use server";

import { apiClient, authenticatedApiClient } from "@/lib/api-client";
import { readResponseBody, toApiResult, type ApiResult } from "@/lib/api-failure";
import { caughtMutationFailure, toMutationFailure } from "@/lib/action-error";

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

export interface ArtworksByArtistResponse {
  artist: Artist;
  artworks: Artwork[];
  pagination: ArtworkPagination;
}

export interface ArtworkMutationResponse {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  artwork?: Artwork;
}

function artworkQuery(page: number, limit: number, search = "") {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search.trim()) {
    params.set("search", search.trim());
  }

  return params;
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
  const response = await apiClient(
    `/api/artworks?${artworkQuery(page, limit, search).toString()}`,
    {
      cache: "no-store",
    },
  );

  return toApiResult<PaginatedArtworksResponse>(response);
}

/**
 * GET /api/artworks/:slug
 *
 * Public endpoint.
 */
export async function getArtworkBySlug(
  slug: string,
): Promise<ApiResult<GetArtworkResponse>> {
  const response = await apiClient(`/api/artworks/${slug}`, {
    cache: "no-store",
  });

  return toApiResult<GetArtworkResponse>(response);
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
  const response = await apiClient(
    `/api/artworks/artists/${slug}/artworks?${artworkQuery(page, limit).toString()}`,
    {
      cache: "no-store",
    },
  );

  return toApiResult<ArtworksByArtistResponse>(response);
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
  const response = await apiClient("/api/artworks/featured", {
    cache: "no-store",
  });

  return toApiResult<GetFeaturedArtworksResponse>(response);
}

async function mutateArtwork(
  response: Response,
  fallback: string,
  successFallback: string,
): Promise<ArtworkMutationResponse> {
  const body = await readResponseBody(response);

  if (body === undefined) {
    return {
      success: false,
      message: `The server returned an invalid response (${response.status}).`,
    };
  }

  if (!response.ok) {
    return toMutationFailure(response.status, body, fallback);
  }

  const data = body as { message?: string; artwork?: Artwork };

  return {
    success: true,
    message:
      typeof data.message === "string" && data.message.trim()
        ? data.message
        : successFallback,
    artwork: data.artwork,
  };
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

    return mutateArtwork(
      response,
      "Failed to create artwork.",
      "Artwork created successfully.",
    );
  } catch (error) {
    return caughtMutationFailure(
      error,
      "Something went wrong while creating the artwork.",
    );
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

    return mutateArtwork(
      response,
      "Failed to update artwork.",
      "Artwork updated successfully.",
    );
  } catch (error) {
    return caughtMutationFailure(
      error,
      "Something went wrong while updating the artwork.",
    );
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

    return mutateArtwork(
      response,
      "Failed to delete artwork.",
      "Artwork deleted successfully.",
    );
  } catch (error) {
    return caughtMutationFailure(
      error,
      "Something went wrong while deleting the artwork.",
    );
  }
}
