import "server-only";
import { sql } from "drizzle-orm";
import { articlePath, searchDeployment } from "@/lib/search-policy";
import { documentFacts, type EditorialDocument, type EditorialNode } from "@/lib/editorial/content";
import { editorialDb } from "./editorial/db";
import type { PublishedDocument } from "./editorial/workflow-schema";
import { requireStaff } from "./identity/guards";
import { collectionRoutes } from "./search-inventory";
import { loadSettings } from "./publication-settings";

const cap = 200;
type Finding = { path: string; title: string; issue: string; severity: "error" | "review" };

export function editorialPaths(body: EditorialDocument, origin: string) {
  const links = new Set<string>();
  let remaining = 6000;
  function visit(node: EditorialNode) {
    if (--remaining < 0) return;
    for (const mark of node.marks ?? []) {
      const href = mark.type === "link" ? mark.attrs?.href : null;
      if (typeof href !== "string" || href.length > 2048 || href.startsWith("#")) continue;
      try {
        const link = new URL(href, origin);
        if (link.origin === origin && !link.username && !link.password && !link.search)
          links.add(link.pathname);
      } catch { /* Historic invalid external data is outside this modeled check. */ }
    }
    if (remaining > 0) for (const child of node.content ?? []) visit(child);
  }
  visit(body);
  return links;
}

export async function searchDiagnostics(headers: Headers) {
  await requireStaff(headers, "owners.manage");
  const site = searchDeployment();
  const [{ rows }, routes, settings] = await Promise.all([
    editorialDb.execute<{ document: PublishedDocument }>(sql`
      SELECT p.document FROM editorial_workflow w
      JOIN editorial_article a ON a.id=w.article_id
      JOIN editorial_publication p ON p.id=w.published_id
      WHERE a.archived_at IS NULL AND a.deleted_at IS NULL AND p.published_at<=now()
      ORDER BY p.published_at DESC,p.id DESC LIMIT ${cap + 1}`),
    collectionRoutes(),
    loadSettings(),
  ]);
  const partial = rows.length > cap;
  const articles = rows.slice(0, cap).map(({ document }) => document);
  const publicPaths = new Set([
    ...routes.map(({ path }) => path),
    ...articles.map(({ slug }) => articlePath(slug)),
    ...Array.from({ length: Math.ceil(articles.length / 20) }, (_, i) =>
      i ? "/latest?page=" + (i + 1) : "/latest"),
  ]);
  const linksToLatest = (item: { enabled: boolean; target: { kind: string; value: string } | null }) =>
    item.enabled && item.target?.kind === "route" && item.target.value === "/latest";
  const inheritedLatest = settings.config.links.some(({ key, enabled }) => enabled && key === "latest");
  const { menu, footer } = settings.presentation;
  const latestReachable = (menu ? menu.some((item) => item.enabled &&
    (linksToLatest(item) || item.children.some(linksToLatest))) : inheritedLatest) ||
    (footer ? footer.some((group) => group.enabled && group.links.some(linksToLatest)) : inheritedLatest);
  const incoming = new Set<string>();
  const duplicates = new Set<string>();
  const titles = new Map<string, string>();
  const findings: Finding[] = [];
  for (const item of articles) {
    const path = articlePath(item.slug);
    const links = editorialPaths(item.body, site.origin);
    const title = (item.seo.title || item.title).trim().toLocaleLowerCase("en");
    const existing = titles.get(title);
    if (existing) { duplicates.add(path); duplicates.add(existing); }
    else titles.set(title, path);
    let missing = 0;
    for (const dest of links) {
      const target = dest === "/category/football-explained" ? "/football-explained" : dest;
      if (target === path) continue;
      if (publicPaths.has(target)) incoming.add(target);
      else if (!partial && target.startsWith("/articles/")) missing++;
    }
    const add = (issue: string, severity: Finding["severity"] = "review") =>
      findings.push({ path, title: item.title, issue, severity });
    if (missing) add(missing + " internal article links lead outside the active canonical inventory. Check withdrawals and aliases.");
    if (!(item.seo.description || item.excerpt || item.subtitle).trim()) add("No search description or editorial summary.");
    if (!item.authors.length) add("No approved public byline.");
    const cover = item.media.find(({ id }) => id === item.featuredImageId);
    if (cover && !(item.featuredAlt || cover.alt).trim()) add("The published cover has no alternative text.");
    if (cover && !cover.credit.trim()) add("The published cover has no attribution.");
    const { headings } = documentFacts(structuredClone(item.body));
    if (headings.some((entry, index) => entry.level > (headings[index - 1]?.level ?? 1) + 1))
      add("The published body skips heading levels.");
  }
  for (const item of articles) {
    const path = articlePath(item.slug);
    if (!incoming.has(path)) findings.push({
      path, title: item.title, issue: "No incoming article-body link in the sample.", severity: "review",
    });
    if (!latestReachable && !incoming.has(path)) findings.push({
      path, title: item.title,
      issue: "Potential orphan in this model. No Latest navigation link or sampled editorial link was found. Other placements remain unverified.",
      severity: "review",
    });
    if (duplicates.has(path)) findings.push({
      path, title: item.title, issue: "Shares search-title text with another sampled article.", severity: "review",
    });
  }
  return { site, scannedAt: new Date().toISOString(), articleCount: articles.length,
    reachableViaLatest: latestReachable ? articles.length : 0, partial, routeCount: publicPaths.size, findings };
}
