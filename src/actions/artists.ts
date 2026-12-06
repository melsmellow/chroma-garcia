"use server";

import { apiClient, authenticatedApiClient } from "@/lib/api-client";
import { markLogged } from "@/lib/logged-error";
import { logUnexpected } from "@/lib/logger";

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

export interface CreateArtistResponse {
  success: boolean;
  message: string;
  artist?: Artist;
}

export type DeleteArtistResult =
  | {
      success: true;
      message: string;
    }
  | {
      success: false;
      message: string;
    };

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

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to delete artist.",
      };
    }

    return {
      success: true,
      message: data.message || "Artist deleted successfully.",
    };
  } catch (error) {
    await logUnexpected(error, {
      event: "artist.delete.failed",
      message: "Delete artist failed",
    });

    return {
      success: false,
      message: "Something went wrong while deleting the artist.",
    };
  }
}

export async function createArtist(
  formData: FormData,
): Promise<CreateArtistResponse> {
  try {
    const response = await authenticatedApiClient(
      "/api/admin/artists",
      {
        method: "POST",
        body: formData,
      },
    );

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      return {
        success: false,
        message: `API returned an invalid response. Status: ${response.status}`,
      };
    }

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to create artist.",
      };
    }

    return {
      success: true,
      message: data.message || "Artist created successfully.",
      artist: data.artist,
    };
  } catch (error) {
    await logUnexpected(error, {
      event: "artist.create.failed",
      message: "Create artist failed",
    });

    return {
      success: false,
      message: "Something went wrong while creating the artist.",
    };
  }
}

export async function getArtists(
  params: GetArtistsParams = {},
): Promise<PaginatedArtistsResponse> {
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

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);

      throw markLogged(
        new Error(errorData?.message || "Failed to fetch artists."),
      );
    }

    return response.json();
  } catch (error) {
    await logUnexpected(error, {
      event: "artist.list.failed",
      message: "Get artists failed",
    });

    throw error instanceof Error ? error : new Error("Unable to load artists.");
  }
}

export async function getArtistBySlug(slug: string): Promise<Artist | null> {
  try {
    const response = await apiClient(`/api/artists/${slug}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    return data.artist;
  } catch (error) {
    await logUnexpected(error, {
      event: "artist.get.failed",
      message: "Get artist failed",
    });

    return null;
  }
}

export async function updateArtist(
  id: string,
  formData: FormData,
): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    const response = await authenticatedApiClient(`/api/admin/artists/${id}`, {
      method: "PATCH",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message ?? "Failed to update artist.",
      };
    }

    return {
      success: true,
      message: data.message ?? "Artist updated successfully.",
    };
  } catch (error) {
    await logUnexpected(error, {
      event: "artist.update.failed",
      message: "Update artist failed",
    });

    return {
      success: false,
      message: "Something went wrong while updating the artist.",
    };
  }
}
