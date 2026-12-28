import { AnalysisArchive, analysisMetadata } from "../archive";
import type { PublicQuery } from "@/lib/football/discovery";
type Props = { searchParams: Promise<PublicQuery> };
export async function generateMetadata({ searchParams }: Props) {
  return analysisMetadata(await searchParams, "pre-match-analysis");
}
export default async function Page({ searchParams }: Props) {
  return <AnalysisArchive raw={await searchParams} type="pre-match-analysis" />;
}
