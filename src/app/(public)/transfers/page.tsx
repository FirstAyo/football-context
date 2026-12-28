import { Archive } from "../archive";
export const metadata = { title: "Transfers" };
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Archive
      kind="category"
      slug="transfer-news"
      title={metadata.title}
      query={searchParams}
    />
  );
}
