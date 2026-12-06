"use server";

import { apiClient, authenticatedApiClient } from "@/lib/api-client";
import { markLogged } from "@/lib/logged-error";
import { logUnexpected } from "@/lib/logger";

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

interface ArtworkMutationResponse {
  success: boolean;
  message: string;
  artwork?: Artwork;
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
 * GET /api/artworks
 *
 * Public endpoint.
 */
export async function getArtworks({
  page = 1,
  limit = 10,
  search = "",
}: GetArtworksParams = {}): Promise<PaginatedArtworksResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search.trim()) {
    params.set("search", search.trim());
  }

  const response = await apiClient(`/api/artworks?${params.toString()}`, {
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw markLogged(new Error(getErrorMessage(data)));
  }

  return data;
}

/**
 * GET /api/artworks/:slug
 *
 * Public endpoint.
 */
export async function getArtworkBySlug(
  slug: string,
): Promise<GetArtworkResponse> {
  const response = await apiClient(`/api/artworks/${slug}`, {
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw markLogged(
      new Error(getErrorMessage(data) || "Failed to fetch artwork."),
    );
  }

  return data;
}

/**
 * GET /api/artworks/artists/:slug/artworks
 *
 * Public endpoint.
 */
export async function getArtworksByArtistSlug(
  slug: string,
  { page = 1, limit = 10 }: GetArtworksByArtistParams = {},
): Promise<ArtworksByArtistResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const response = await apiClient(
    `/api/artworks/artists/${slug}/artworks?${params.toString()}`,
    {
      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw markLogged(new Error(getErrorMessage(data)));
  }

  return data;
}

export interface GetFeaturedArtworksResponse {
  artworks: Artwork[];
}

/**
 * GET /api/artworks/featured
 *
 * Public endpoint.
 */
export async function getFeaturedArtworks(): Promise<GetFeaturedArtworksResponse> {
  const response = await apiClient("/api/artworks/featured", {
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw markLogged(new Error(getErrorMessage(data)));
  }

  return data;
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

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to create artwork.",
      };
    }

    return {
      success: true,
      message: data.message || "Artwork created successfully.",
      artwork: data.artwork,
    };
  } catch (error) {
    await logUnexpected(error, {
      event: "artwork.create.failed",
      message: "Create artwork failed",
    });

    return {
      success: false,
      message: "Something went wrong while creating the artwork.",
    };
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

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to update artwork.",
      };
    }

    return {
      success: true,
      message: data.message || "Artwork updated successfully.",
      artwork: data.artwork,
    };
  } catch (error) {
    await logUnexpected(error, {
      event: "artwork.update.failed",
      message: "Update artwork failed",
    });

    return {
      success: false,
      message: "Something went wrong while updating the artwork.",
    };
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

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to delete artwork.",
      };
    }

    return {
      success: true,
      message: data.message || "Artwork deleted successfully.",
    };
  } catch (error) {
    await logUnexpected(error, {
      event: "artwork.delete.failed",
      message: "Delete artwork failed",
    });

    return {
      success: false,
      message: "Something went wrong while deleting the artwork.",
    };
  }
}
