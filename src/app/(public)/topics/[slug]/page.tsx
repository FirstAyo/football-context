import type { PublicQuery } from "@/lib/football/discovery";
import { TopicDetail, collectionDetailMetadata } from "../../learning-pages";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<PublicQuery>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  return collectionDetailMetadata(
    "topic",
    (await params).slug,
    await searchParams,
  );
}
export default async function Page({ params, searchParams }: Props) {
  return <TopicDetail slug={(await params).slug} raw={await searchParams} />;
}
