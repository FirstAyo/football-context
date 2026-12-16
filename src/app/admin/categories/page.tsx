import { CollectionPage } from "@/components/editorial/collection-page";
export const dynamic = "force-dynamic";
export default function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <CollectionPage {...props} kind="category" />;
}
