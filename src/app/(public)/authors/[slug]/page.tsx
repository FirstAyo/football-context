import { Archive, archiveMetadata } from "../../archive";
export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  return archiveMetadata("authors", (await params).slug, (await searchParams).page);
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Archive kind="authors" slug={(await params).slug} query={searchParams} />
  );
}
