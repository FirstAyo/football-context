import type { PublicQuery } from "@/lib/football/discovery";
import { TopicDetail } from "../../learning-pages";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<PublicQuery>;
}) {
  return (
    <TopicDetail slug={(await params).slug} raw={await searchParams} legacy />
  );
}
