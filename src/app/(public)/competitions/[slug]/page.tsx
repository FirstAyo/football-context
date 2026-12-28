import { Hub, hubMetadata } from "../../hub";
import type { PublicQuery } from "@/lib/football/discovery";
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<PublicQuery>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  return hubMetadata("competition", (await params).slug, await searchParams);
}
export default async function Page({ params, searchParams }: Props) {
  return (
    <Hub kind="competition" slug={(await params).slug} query={searchParams} />
  );
}
