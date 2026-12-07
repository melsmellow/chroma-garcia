import type { Metadata } from "next";
import { getArtworkBySlug } from "@/actions/artworks";
import HttpStatusScreen from "@/components/HttpStatusScreen";

import type { ArtworkDetails as ArtworkDetailsType } from "@/types/artworks";
import ArtworkDetails from "@/components/admin/ArtworkDetails";

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const result = await getArtworkBySlug(slug);

  if (!result.ok) {
    return {
      title: "Artwork",
    };
  }

  return {
    title: `${result.data.artwork.title} — ${result.data.artwork.artist.name}`,
  };
}

export default async function ArtworkPage({ params }: Props) {
  const { slug } = await params;

  const result = await getArtworkBySlug(slug);

  if (!result.ok) {
    return (
      <HttpStatusScreen
        status={result.status}
        retryHref={`/gallery/${slug}`}
      />
    );
  }

  const artwork: ArtworkDetailsType = result.data.artwork;

  return <ArtworkDetails artwork={artwork} />;
}
