import { Archive, archiveMetadata } from "../archive";
export async function generateMetadata({ searchParams }: {
  searchParams: Promise<{ page?: string }>;
}) {
  return archiveMetadata("category", "transfer-news", (await searchParams).page, "Transfers");
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Archive
      kind="category"
      slug="transfer-news"
      title="Transfers"
      query={searchParams}
    />
  );
}
