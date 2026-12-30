import { Archive, archiveMetadata } from "../archive";
export async function generateMetadata({ searchParams }: {
  searchParams: Promise<{ page?: string }>;
}) {
  return archiveMetadata("category", "injury-updates", (await searchParams).page, "Injuries");
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Archive
      kind="category"
      slug="injury-updates"
      title="Injuries"
      query={searchParams}
    />
  );
}
