import "server-only";
import { sql, type SQL } from "drizzle-orm";
import type { Settings } from "@/lib/publication";
import type { Target, Website } from "@/lib/website";
import { getSiteConfig } from "@/lib/site-config";
import { editorialDb as db, type EditorialDb } from "./editorial/db";

export type ReferenceKind =
  | Exclude<Target["kind"], "route">
  | "asset"
  | "guide";
export type Reference = {
  id: string;
  label: string;
  href: string;
  scope: string;
};
const active = sql`a.archived_at is null and a.deleted_at is null and p.published_at<=now()`;
const editions = sql`editorial_workflow w join editorial_article a on a.id=w.article_id
  join editorial_publication p on p.id=w.published_id`;
const education = [
  "football-explained",
  "football-tactics",
  "football-history-records",
  "competition-guides",
];
function choices(kind: ReferenceKind) {
  if (kind === "article" || kind === "guide")
    return sql`
    select a.id,p.document->>'title' as label,'/articles/'||(p.document->>'slug') as href,
      p.document->'category'->>'slug' as scope
    from ${editions} where ${active}
    ${
      kind === "guide"
        ? sql`and p.document->'category'->>'slug' in (${sql.join(
            education.map((item) => sql`${item}`),
            sql`,`,
          )})`
        : sql``
    }`;
  if (kind === "team" || kind === "competition")
    return sql`
    select h.id,h.name as label,'/'||${kind === "team" ? "teams" : "competitions"}::text||'/'||h.slug as href,h.classification as scope
    from football_hub h where h.kind=${kind} and h.archived_at is null and h.visible and h.ready`;
  if (kind === "topic" || kind === "series")
    return sql`
    select c.id,c.name as label,'/'||${kind === "topic" ? "topics" : "series"}::text||'/'||c.slug as href,'' as scope
    from editorial_collection c where c.kind=${kind} and c.archived_at is null and exists (
      select 1 from ${editions} where ${active} and p.document @> jsonb_build_object('collections',
        jsonb_build_array(jsonb_build_object('id',c.id::text,'kind',c.kind)))
    )`;
  return sql`
    select m.id,m.name as label,'/media/'||m.id||'/thumb.webp' as href,
      case when m.source_width=m.source_height then 'square' else 'raster' end as scope
    from editorial_media_asset m where m.state='ready' and m.archived_at is null
    and m.rights<>'' and m.alt<>'' and m.source_width>0 and m.source_height>0 and (
      exists(select 1 from ${editions} where ${active} and p.document->'media' @> jsonb_build_array(jsonb_build_object('id',m.id::text)))
      or exists(select 1 from football_hub h where h.visible and h.ready and h.archived_at is null and m.id in (h.logo_id,h.cover_id))
    )`;
}
export async function websiteReferences(
  kind: ReferenceKind,
  input: { ids?: string[]; q?: string; page?: number },
  tx: EditorialDb = db,
) {
  if (input.ids?.length === 0) return [];
  const where: SQL[] = [];
  if (input.ids)
    where.push(
      sql`id in (${sql.join(
        input.ids.map((id) => sql`${id}::uuid`),
        sql`,`,
      )})`,
    );
  if (input.q)
    where.push(
      sql`label ilike ${"%" + input.q.replace(/[\\%_]/g, "\\$&") + "%"}`,
    );
  return (
    await tx.execute<Reference>(sql`
    select * from (${choices(kind)}) eligible
    ${where.length ? sql`where ${sql.join(where, sql` and `)}` : sql``}
    order by lower(label),id limit ${input.ids?.length ?? 21}
    offset ${((input.page ?? 1) - 1) * 20}`)
  ).rows;
}

export function fixedDestination(route: string, pages: Settings["pages"]) {
  const page = pages.find((p) => "/" + p.key === route);
  return !page || page.enabled ? route : null;
}
export async function resolvedLinks(targets: Target[]) {
  const kinds = ["article", "topic", "series", "competition", "team"] as const;
  const rows = await Promise.all(
    kinds.map((kind) =>
      websiteReferences(kind, {
        ids: [
          ...new Set(
            targets
              .filter((target) => target.kind === kind)
              .map((target) => target.value),
          ),
        ],
      }),
    ),
  );
  return new Map(
    rows.flatMap((list, index) =>
      list.map((row) => [kinds[index] + ":" + row.id, row.href] as const),
    ),
  );
}
export function externalPublicPath(path: string) {
  return getSiteConfig(process.env).origin + path;
}
export async function websiteIssues(
  draft: Website,
  pages: Settings["pages"],
  tx: EditorialDb = db,
) {
  const entries: {
    kind: ReferenceKind;
    id: string;
    location: string;
    scope?: string;
  }[] = [];
  const issues: string[] = [];
  const p = draft.presentation;
  function add(
    kind: ReferenceKind,
    ids: string[],
    location: string,
    scope?: string,
  ) {
    entries.push(...ids.map((id) => ({ kind, id, location, scope })));
  }
  function link(target: Target | null, location: string) {
    if (!target) return;
    if (target.kind === "route") {
      if (!fixedDestination(target.value, pages))
        issues.push(location + " points to an unpublished page.");
    } else add(target.kind, [target.value], location);
  }
  if (p.logo) add("asset", [p.logo], "Site logo");
  if (p.favicon) add("asset", [p.favicon], "Favicon", "square");
  if (p.search?.socialImage)
    add("asset", [p.search.socialImage], "Default social image");
  for (const menu of p.menu ?? [])
    if (menu.enabled) {
      link(menu.target, "Header: " + menu.label);
      for (const child of menu.children)
        if (child.enabled) link(child.target, "Header: " + child.label);
    }
  for (const group of p.footer ?? [])
    if (group.enabled)
      for (const row of group.links)
        if (row.enabled) link(row.target, "Footer: " + row.label);
  for (const row of p.home ?? [])
    if (row.enabled && (row.mode === "manual" || row.mode === "fallback")) {
      if (row.key === "learning")
        issues.push("The learning band uses its own editorial controls.");
      else if (row.key === "teams" || row.key === "competitions")
        add(row.key === "teams" ? "team" : "competition", row.ids, row.label);
      else
        add(
          "article",
          row.ids,
          row.label,
          ["featured", "latest"].includes(row.key) ? undefined : row.key,
        );
    }
  if (p.knowledge) {
    if (p.knowledge.featured.enabled && p.knowledge.featured.mode === "manual")
      add("guide", p.knowledge.featured.ids, "Featured guides");
    if (p.knowledge.topics.enabled && p.knowledge.topics.mode === "manual")
      add("topic", p.knowledge.topics.ids, "Explore topics");
    if (p.knowledge.series.enabled && p.knowledge.series.mode === "manual")
      add("series", p.knowledge.series.ids, "Learn in order");
  }
  add("team", p.highlights.teams, "Featured teams");
  add("competition", p.highlights.competitions, "Featured competitions");
  for (const kind of new Set(entries.map((row) => row.kind))) {
    const group = entries.filter((row) => row.kind === kind);
    const found = new Map(
      (
        await websiteReferences(
          kind,
          { ids: [...new Set(group.map((row) => row.id))] },
          tx,
        )
      ).map((row) => [row.id, row]),
    );
    for (const { id, location, scope } of group) {
      const row = found.get(id);
      if (!row || (scope && scope !== row.scope))
        issues.push(
          location + " has a missing, unpublished or incompatible selection.",
        );
    }
  }
  return [...new Set(issues)];
}
