import type { PublicQuery } from "@/lib/football/discovery";
import { SeriesDetail, collectionDetailMetadata } from "../../learning-pages";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<PublicQuery>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  return collectionDetailMetadata(
    "series",
    (await params).slug,
    await searchParams,
  );
}
export default async function Page({ params, searchParams }: Props) {
  return <SeriesDetail slug={(await params).slug} raw={await searchParams} />;
}
