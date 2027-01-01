import { publishedContent } from "@/server/editorial/published";
import { loadSettings } from "@/server/publication-settings";
import { canonicalPage } from "@/lib/search-policy";
import { escapeXml } from "@/server/search-metadata";
export const dynamic = "force-dynamic";
export async function GET() {
  const [articles, { config }] = await Promise.all([
    publishedContent({ indexable: true }),
    loadSettings(),
  ]);
  const items = articles.map((item) =>
    `<item><title>${escapeXml(item.title)}</title><link>${escapeXml(item.url)}</link><guid isPermaLink="false">${escapeXml(item.id)}</guid><pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate><description>${escapeXml(item.excerpt)}</description></item>`
  ).join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${escapeXml(config.name)}</title><link>${escapeXml(canonicalPage("/"))}</link><atom:link href="${escapeXml(canonicalPage("/rss.xml"))}" rel="self" type="application/rss+xml"/><description>${escapeXml(config.description || "Latest articles")}</description>${items}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
