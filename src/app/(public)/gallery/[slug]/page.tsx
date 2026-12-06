import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getArtworkBySlug } from "@/actions/artworks";
import { logUnexpected } from "@/lib/logger";

import type { ArtworkDetails as ArtworkDetailsType } from "@/types/artworks";
import ArtworkDetails from "@/components/admin/ArtworkDetails";

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  try {
    const data = await getArtworkBySlug(slug);

    return {
      title: `${data.artwork.title} — ${data.artwork.artist.name}`,
    };
  } catch {
    return {
      title: "Artwork",
    };
  }
}

export default async function ArtworkPage({ params }: Props) {
  const { slug } = await params;

  let artwork: ArtworkDetailsType;

  try {
    const data = await getArtworkBySlug(slug);

    artwork = data.artwork;
  } catch (error) {
    await logUnexpected(error, {
      event: "artwork.page.failed",
      message: "Failed to load artwork",
      endpoint: "/gallery",
    });

    notFound();
  }

  return <ArtworkDetails artwork={artwork} />;
}
