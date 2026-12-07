"use server";

import { apiClient, authenticatedApiClient } from "@/lib/api-client";
import { readResponseBody, toApiResult, type ApiResult } from "@/lib/api-failure";
import { caughtMutationFailure, toMutationFailure } from "@/lib/action-error";

export interface ArtistSocial {
  instagram?: string;
  facebook?: string;
  website?: string;
}

export interface Artist {
  _id: string;
  slug: string;
  name: string;
  artStyle: string;
  medium: string;
  palette: string[];
  bio: string;
  social?: ArtistSocial;
  portraitUrl?: string;
}

export interface GetArtistsParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface PaginatedArtistsResponse {
  artists: Artist[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ArtistMutationResponse {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  artist?: Artist;
}

export type DeleteArtistResult = ArtistMutationResponse;

async function mutateArtist(
  response: Response,
  fallback: string,
  successFallback: string,
): Promise<ArtistMutationResponse> {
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

  const data = body as { message?: string; artist?: Artist };

  return {
    success: true,
    message:
      typeof data.message === "string" && data.message.trim()
        ? data.message
        : successFallback,
    artist: data.artist,
  };
}

export async function deleteArtist(
  artistId: string,
): Promise<DeleteArtistResult> {
  try {
    const response = await authenticatedApiClient(
      `/api/admin/artists/${artistId}`,
      {
        method: "DELETE",
      },
    );

    const contentType = response.headers.get("content-type");

    if (!contentType?.includes("application/json")) {
      return {
        success: false,
        message: "The server returned an invalid response.",
      };
    }

    return mutateArtist(
      response,
      "Failed to delete artist.",
      "Artist deleted successfully.",
    );
  } catch (error) {
    return caughtMutationFailure(
      error,
      "Something went wrong while deleting the artist.",
    );
  }
}

export async function createArtist(
  formData: FormData,
): Promise<ArtistMutationResponse> {
  try {
    const response = await authenticatedApiClient("/api/admin/artists", {
      method: "POST",
      body: formData,
    });

    return mutateArtist(
      response,
      "Failed to create artist.",
      "Artist created successfully.",
    );
  } catch (error) {
    return caughtMutationFailure(
      error,
      "Something went wrong while creating the artist.",
    );
  }
}

export async function getArtists(
  params: GetArtistsParams = {},
): Promise<ApiResult<PaginatedArtistsResponse>> {
  const { page = 1, limit = 10, search = "" } = params;

  const searchParams = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search.trim()) {
    searchParams.set("search", search.trim());
  }

  const response = await apiClient(`/api/artists?${searchParams.toString()}`, {
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  return toApiResult<PaginatedArtistsResponse>(response);
}

export async function getArtistBySlug(
  slug: string,
): Promise<ApiResult<{ artist: Artist }>> {
  const response = await apiClient(`/api/artists/${slug}`, {
    cache: "no-store",
  });

  return toApiResult<{ artist: Artist }>(response);
}

export async function updateArtist(
  id: string,
  formData: FormData,
): Promise<ArtistMutationResponse> {
  try {
    const response = await authenticatedApiClient(`/api/admin/artists/${id}`, {
      method: "PATCH",
      body: formData,
    });

    return mutateArtist(
      response,
      "Failed to update artist.",
      "Artist updated successfully.",
    );
  } catch (error) {
    return caughtMutationFailure(
      error,
      "Something went wrong while updating the artist.",
    );
  }
}
