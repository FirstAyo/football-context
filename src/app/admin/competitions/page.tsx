import { FootballPage } from "@/components/football/pages";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <FootballPage resource="competitions" query={await searchParams} />;
}
