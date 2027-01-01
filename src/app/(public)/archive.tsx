import { notFound, permanentRedirect } from "next/navigation";
import { publishedContent } from "@/server/editorial/published";
import { Avatar } from "./articles/reading";
import { Reader, Stories, PageHead, Learning } from "./stories";
import { loadSettings } from "@/server/publication-settings";
import { pageMetadata } from "@/server/search-metadata";
import { cache } from "react";

const destinations = new Map([
  ["match-analysis", "match-analysis"],
  ["transfer-news", "transfers"],
  ["injury-updates", "injuries"],
  ["football-explained", "football-explained"],
]);
type Kind = "category" | "authors" | "series" | "topic";
const archiveItems = cache((kind: Kind, slug: string, page: number, knowledge: boolean) =>
  publishedContent({ archive: knowledge ? undefined : { kind, slug }, learning: knowledge, page }));
function archiveNumber(raw: unknown, slug: string) {
  if (typeof raw !== "string" || !/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 1000 || slug.length > 140)
    notFound();
  return Number(raw);
}
const paged = (path: string, page: number) =>
  page === 1 ? path : path + "?page=" + page;

export async function archiveMetadata(kind: Kind, slug: string, raw: unknown = "1", title?: string) {
  const page = archiveNumber(raw, slug);
  const target = kind === "category" && destinations.get(slug);
  const path = paged(target ? "/" + target : "/" + kind + "/" + encodeURIComponent(slug), page);
  if (target && !title) permanentRedirect(path);
  const [item] = await archiveItems(kind, slug, page, false);
  if (!item && (!title || page > 1)) notFound();
  const person = kind === "authors" ? item?.authors.find((author) => author.slug === slug) : undefined;
  const name = title || person?.name || item?.category.name || slug;
  return pageMetadata(page === 1 ? name : name + " · Page " + page,
    person?.biography || undefined, path, Boolean(item));
}
export async function Archive({
  kind,
  slug,
  query,
  title,
  knowledge = false,
}: {
  kind: Kind;
  slug: string;
  query: Promise<{ page?: string }>;
  title?: string;
  knowledge?: boolean;
}) {
  const { page: raw = "1" } = await query;
  if (
    typeof raw !== "string" ||
    !/^[1-9]\d{0,3}$/.test(raw) ||
    Number(raw) > 1000 ||
    slug.length > 140 ||
    (!title && slug === "*")
  )
    notFound();
  const page = Number(raw);
  const website = await loadSettings();
  const route = destinations.get(slug);
  const path = kind === "category" && route
    ? "/" + route
    : "/" + kind + "/" + encodeURIComponent(slug);
  if (kind === "category" && !title && route)
    permanentRedirect(paged(path, page));
  const archive = knowledge ? undefined : { kind, slug };
  const items = await archiveItems(kind, slug, page, knowledge);
  const first = items[0];
  if (!first && (!title || page > 1)) notFound();
  const heading =
    title ||
    (kind === "category"
      ? first.category.name
      : kind === "authors"
        ? first.authors.find((a) => a.slug === slug)?.name
        : first.collections.find((c) => c.kind === kind && c.slug === slug)
            ?.name);
  const profile =
    kind === "authors"
      ? first?.authors.find((person) => person.slug === slug)
      : undefined;
  const portrait = first?.media.find((asset) => asset.id === profile?.imageId);
  const more =
    page < 1000 &&
    items.length === 20 &&
    (await publishedContent({ archive, learning: knowledge, page: page + 1 }))
      .length > 0;
  return (
    <Reader website={website}>
      {knowledge || kind === "topic" || slug === "football-explained" ? (
        <Learning
          title={heading}
          intro={
            first?.collections.find((c) => c.slug === slug)?.introduction ?? ""
          }
        />
      ) : (
        <PageHead title={heading}>
          {profile && (
            <div className="reading-profile">
              <Avatar name={profile.name} photo={portrait} />
              <div>
                {profile.biography && <p>{profile.biography}</p>}
                {portrait?.credit && (
                  <p className="reading-credit">{portrait.credit}</p>
                )}
              </div>
            </div>
          )}
          {kind === "series" && first && (
            <>
              <p>
                {first.collections.find((c) => c.slug === slug)?.introduction ||
                  first.collections.find((c) => c.slug === slug)?.description}
              </p>
              {page === 1 && slug !== "*" && (
                <a href={first.url}>Start reading →</a>
              )}
            </>
          )}
        </PageHead>
      )}
      {items.length ? (
        <Stories
          items={items}
          mode={website.presentation.listings === "list" ? "compact" : "grid"}
        />
      ) : (
        <p>No articles have been published here yet.</p>
      )}
      <nav aria-label="Archive pages">
        {page > 1 && <a href={paged(path, page - 1)}>Previous</a>}
        {more && <a href={"?page=" + (page + 1)}>Next</a>}
      </nav>
    </Reader>
  );
}
