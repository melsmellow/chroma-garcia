import type { Metadata } from "next";

import { getArtworkBySlug } from "@/actions/artworks";

import type { ArtworkDetails as ArtworkDetailsType } from "@/types/artworks";
import ArtworkDetails from "@/components/admin/ArtworkDetails";
import PageFailure from "@/components/errors/PageFailure";

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  try {
    const data = await getArtworkBySlug(slug);

    if (!data.ok) {
      return {
        title: "Artwork",
      };
    }

    return {
      title: `${data.data.artwork.title} — ${data.data.artwork.artist.name}`,
    };
  } catch {
    return {
      title: "Artwork",
    };
  }
}

export default async function ArtworkPage({ params }: Props) {
  const { slug } = await params;

  const data = await getArtworkBySlug(slug);

  if (!data.ok) {
    return <PageFailure status={data.status} />;
  }

  const artwork: ArtworkDetailsType = data.data.artwork;

  return <ArtworkDetails artwork={artwork} />;
}
