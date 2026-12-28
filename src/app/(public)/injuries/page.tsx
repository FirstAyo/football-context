import { Archive } from "../archive";
export const metadata = { title: "Injuries" };
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Archive
      kind="category"
      slug="injury-updates"
      title={metadata.title}
      query={searchParams}
    />
  );
}
