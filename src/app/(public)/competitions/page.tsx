import { Directory, directoryMetadata } from "../directory";
import type { PublicQuery } from "@/lib/football/discovery";
type Props = { searchParams: Promise<PublicQuery> };
export async function generateMetadata({ searchParams }: Props) {
  return directoryMetadata("competitions", await searchParams);
}
export default function Page({ searchParams }: Props) {
  return <Directory name="competitions" query={searchParams} />;
}
