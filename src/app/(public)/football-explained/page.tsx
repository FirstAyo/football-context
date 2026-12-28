import type { PublicQuery } from "@/lib/football/discovery";
import {
  KnowledgeCategory,
  knowledgeCategoryMetadata,
} from "../learning-pages";

type Props = { searchParams: Promise<PublicQuery> };
const slug = "football-explained";
export async function generateMetadata({ searchParams }: Props) {
  return knowledgeCategoryMetadata(slug, await searchParams);
}
export default async function Page({ searchParams }: Props) {
  return <KnowledgeCategory slug={slug} raw={await searchParams} />;
}
