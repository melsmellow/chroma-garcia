"use server";

import { unstable_rethrow } from "next/navigation";

import { apiClient, authenticatedApiClient } from "@/lib/api-client";
import {
  networkFailure,
  readApiResult,
  type ApiFieldErrors,
  type ApiResult,
} from "@/lib/api-error";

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
  bio: string;
  palette: string[];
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

type MutationFailure = {
  success: false;
  message: string;
  fields: ApiFieldErrors;
  status: number | null;
};

export type CreateArtistResponse =
  | {
      success: true;
      message: string;
      artist?: Artist;
    }
  | MutationFailure;

export type DeleteArtistResult =
  | {
      success: true;
      message: string;
    }
  | MutationFailure;

export type UpdateArtistResponse =
  | {
      success: true;
      message: string;
    }
  | MutationFailure;

function mutationFailure(
  status: number | null,
  message: string,
  fields: ApiFieldErrors = {},
): MutationFailure {
  return { success: false, status, message, fields };
}

function caughtMutation(error: unknown, label: string): MutationFailure {
  unstable_rethrow(error);
  console.error(label, error);
  return mutationFailure(null, networkFailure().message);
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

    const result = await readApiResult<{ message?: string }>(response);

    if (!result.ok) {
      return mutationFailure(result.status, result.message, result.fields);
    }

    return {
      success: true,
      message: result.data.message || "Artist deleted successfully.",
    };
  } catch (error) {
    return caughtMutation(error, "Delete artist server action error:");
  }
}

export async function createArtist(
  formData: FormData,
): Promise<CreateArtistResponse> {
  try {
    const response = await authenticatedApiClient("/api/admin/artists", {
      method: "POST",
      body: formData,
    });

    const result = await readApiResult<{
      message?: string;
      artist?: Artist;
    }>(response);

    if (!result.ok) {
      return mutationFailure(result.status, result.message, result.fields);
    }

    return {
      success: true,
      message: result.data.message || "Artist created successfully.",
      artist: result.data.artist,
    };
  } catch (error) {
    return caughtMutation(error, "Create artist server action error:");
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

  try {
    const response = await apiClient(
      `/api/artists?${searchParams.toString()}`,
      {
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
      },
    );

    return readApiResult<PaginatedArtistsResponse>(response);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get artists error:", error);
    return { ok: false, ...networkFailure() };
  }
}

export async function getArtistBySlug(
  slug: string,
): Promise<ApiResult<Artist>> {
  try {
    const response = await apiClient(`/api/artists/${slug}`, {
      cache: "no-store",
    });

    const result = await readApiResult<{ artist?: Artist }>(response);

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

    return { ok: true, data: result.data.artist };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get artist error:", error);
    return { ok: false, ...networkFailure() };
  }
}

export async function updateArtist(
  id: string,
  formData: FormData,
): Promise<UpdateArtistResponse> {
  try {
    const response = await authenticatedApiClient(`/api/admin/artists/${id}`, {
      method: "PATCH",
      body: formData,
    });

    const result = await readApiResult<{ message?: string }>(response);

    if (!result.ok) {
      return mutationFailure(result.status, result.message, result.fields);
    }

    return {
      success: true,
      message: result.data.message ?? "Artist updated successfully.",
    };
  } catch (error) {
    return caughtMutation(error, "Update artist server action error:");
  }
}
