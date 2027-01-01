import "server-only";
import { sql } from "drizzle-orm";
import { canonicalPage, articlePath } from "@/lib/search-policy";
import { collectionPath } from "@/lib/editorial/knowledge";
import { learningCollections, populatedEducationCategories, publishedEducationKey } from "./editorial/knowledge";
import { matchFilters, publicCategoryIdentities, publishedContent, sitemapArticleCount, sitemapArticles } from "./editorial/published";
import { editorialDb } from "./editorial/db";
import { loadSettings } from "./publication-settings";
import { escapeXml } from "./search-metadata";

export const sitemapPageSize = 1000;
export type SearchEntry = { path: string; modified?: string };
const asPaths = (paths: readonly string[]) => paths.map((path) => ({ path }));
const categoryAliases: Record<string, string> = {
  "football-explained": "/football-explained",
  "transfer-news": "/transfers",
  "injury-updates": "/injuries",
  "match-analysis": "/match-analysis",
};

export async function searchHubs() {
  return (await editorialDb.execute<{
    kind: "team" | "competition"; slug: string; classification: string; substantive: boolean;
  }>(sql`SELECT kind,slug,classification,(trim(description)<>'' OR trim(overview)<>'') AS substantive
    FROM football_hub WHERE visible AND ready AND archived_at IS NULL
    ORDER BY kind,slug LIMIT 1001`)).rows;
}

export async function collectionRoutes() {
  const [site, categoryKeys, education, topics, series, hubs, sample, pre, post, authors] = await Promise.all([
    loadSettings(), publicCategoryIdentities(), populatedEducationCategories(),
    learningCollections("topic", { size: 500 }),
    learningCollections("series", { size: 500 }),
    searchHubs(), publishedContent({ size: 1 }),
    publishedContent({ size: 1, analysis: matchFilters.parse({ type: "pre-match-analysis" }) }),
    publishedContent({ size: 1, analysis: matchFilters.parse({ type: "post-match-analysis" }) }),
    editorialDb.execute<{ slug: string }>(sql`SELECT DISTINCT person->>'slug' AS slug
      FROM editorial_workflow w JOIN editorial_article a ON a.id=w.article_id
      JOIN editorial_publication p ON p.id=w.published_id
      CROSS JOIN LATERAL jsonb_array_elements(p.document->'authors') person
      WHERE a.archived_at IS NULL AND a.deleted_at IS NULL AND p.published_at<=now()
        AND person->>'slug' ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      ORDER BY slug LIMIT 500`),
  ]);
  return asPaths([...new Set([
    ...site.config.pages.filter(({ enabled, body }) => enabled && body.trim()).map(({ key }) => "/" + key),
    ...(sample.length ? ["/", "/latest"] : []),
    ...categoryKeys.flatMap(({ id, slug }) => publishedEducationKey(id)
      ? []
      : [categoryAliases[slug] ?? "/category/" + encodeURIComponent(slug)]),
    ...(pre.length || post.length ? ["/match-analysis"] : []),
    ...(pre.length ? ["/match-analysis/pre-match"] : []),
    ...(post.length ? ["/match-analysis/post-match"] : []),
    ...(education.length ? ["/knowledge", ...education.map(({ href }) => href)] : []),
    ...(topics.items.length ? ["/topics", ...topics.items.map(({ slug }) => collectionPath("topic", slug))] : []),
    ...(series.items.length ? ["/series", ...series.items.map(({ slug }) => collectionPath("series", slug))] : []),
    ...authors.rows.map(({ slug }) => "/authors/" + encodeURIComponent(slug)),
    ...(hubs.some(({ kind }) => kind === "team") ? ["/teams"] : []),
    ...(hubs.some(({ kind }) => kind === "competition") ? ["/competitions"] : []),
    ...(hubs.some(({ classification }) => classification === "domestic-league") ? ["/leagues"] : []),
    ...hubs.slice(0, 1000).filter(({ substantive }) => substantive)
      .map(({ kind, slug }) => (kind === "team" ? "/teams/" : "/competitions/") + encodeURIComponent(slug)),
  ])].sort());
}

export async function articleRoutes(offset = 0, limit = sitemapPageSize) {
  return (await sitemapArticles(limit, offset)).map(({ slug, modifiedAt }) => ({
    path: articlePath(slug),
    modified: modifiedAt.toISOString(),
  }));
}

export function sitemapParts(total: number, pageSize = sitemapPageSize) {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 10000)
    throw new Error("Invalid sitemap bounds");
  return Math.ceil(total / pageSize);
}

export function sitemapXml(entries: SearchEntry[], kind: "index" | "urls" = "urls") {
  const root = kind === "index" ? "sitemapindex" : "urlset";
  const item = kind === "index" ? "sitemap" : "url";
  return '<?xml version="1.0" encoding="UTF-8"?>' +
    `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    [...new Map(entries.map((entry) => [entry.path, entry])).values()].map(({ path, modified }) =>
      `<${item}><loc>${escapeXml(canonicalPage(path))}</loc>` +
      (modified ? `<lastmod>${escapeXml(modified)}</lastmod>` : "") + `</${item}>`).join("") +
    `</${root}>`;
}

export async function mainSitemap() {
  const total = await sitemapArticleCount();
  const parts = sitemapParts(total);
  if (parts > 49999) throw new Error("Sitemap exceeds index capacity");
  return parts > 1 ? sitemapXml(asPaths([
    "/sitemap.xml/collections.xml",
    ...Array.from({ length: parts }, (_, i) => "/sitemap.xml/" + (i + 1) + ".xml"),
  ]), "index") : sitemapXml([...(await collectionRoutes()), ...(await articleRoutes())]);
}
