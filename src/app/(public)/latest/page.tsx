import { notFound } from "next/navigation";
import { publishedContent } from "@/server/editorial/published";
import { Reader, Stories, PageHead } from "../stories";
import { loadSettings } from "@/server/publication-settings";
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ page?: string }> };
async function pageNumber(props: Props) {
  const { page = "1" } = await props.searchParams;
  if (
    typeof page !== "string" ||
    !/^[1-9]\d{0,3}$/.test(page) ||
    Number(page) > 1000
  )
    notFound();
  return Number(page);
}
const path = (page: number) =>
  page === 1 ? "/latest" : "/latest?page=" + page;
export async function generateMetadata(props: Props) {
  const page = await pageNumber(props);
  return {
    title: "Latest articles · " + page,
    alternates: { canonical: path(page) },
  };
}
export default async function Latest(props: Props) {
  const page = await pageNumber(props);
  const items = await publishedContent({ page });
  const site = await loadSettings();
  if (page > 1 && !items.length) notFound();
  const more =
    page < 1000 &&
    items.length === 20 &&
    (await publishedContent({ page: page + 1 })).length > 0;
  return (
    <Reader website={site}>
      <PageHead title="Latest articles" />
      {items.length ? (
        <Stories
          items={items}
          mode={site.presentation.listings === "list" ? "compact" : "grid"}
        />
      ) : (
        <p>No articles have been published yet.</p>
      )}
      <nav aria-label="Archive pages">
        {page > 1 && <a href={path(page - 1)}>Newer articles</a>}
        {more && <a href={path(page + 1)}>Older articles</a>}
      </nav>
    </Reader>
  );
}
