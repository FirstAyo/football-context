import { Directory, directoryMetadata } from "../directory";
import type { PublicQuery } from "@/lib/football/discovery";
type Props = { searchParams: Promise<PublicQuery> };
export async function generateMetadata({ searchParams }: Props) {
  return directoryMetadata("leagues", await searchParams);
}
export default function Page({ searchParams }: Props) {
  return <Directory name="leagues" query={searchParams} />;
}
