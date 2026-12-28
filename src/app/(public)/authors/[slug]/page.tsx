import { Archive } from "../../archive";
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
