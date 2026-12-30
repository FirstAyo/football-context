import type { PublicQuery } from "@/lib/football/discovery";
import { educationArchiveKey } from "@/server/editorial/knowledge";
import { Archive, archiveMetadata } from "../../archive";
import {
  KnowledgeCategory,
  knowledgeCategoryMetadata,
} from "../../learning-pages";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<PublicQuery>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  const { slug } = await params;
  return (await educationArchiveKey(slug))
    ? knowledgeCategoryMetadata(slug, await searchParams)
    : archiveMetadata("category", slug, (await searchParams).page);
}
export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  return (await educationArchiveKey(slug)) ? (
    <KnowledgeCategory slug={slug} raw={await searchParams} legacy />
  ) : (
    <Archive kind="category" slug={slug} query={searchParams} />
  );
}
