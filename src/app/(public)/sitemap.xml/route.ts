import { getSiteConfig } from "@/lib/site-config";
import { sitemapArticles } from "@/server/editorial/published";
import { loadSettings } from "@/server/publication-settings";
import { collectionPath } from "@/lib/editorial/knowledge";
import {
  educationCategories,
  learningCollections,
} from "@/server/editorial/knowledge";
import { sql } from "drizzle-orm";
export const dynamic = "force-dynamic";
export async function GET() {
  const [articles, { config }, categories, topics, series] = await Promise.all([
    sitemapArticles(),
    loadSettings(),
    educationCategories(sql`true`),
    learningCollections("topic", { size: 500 }),
    learningCollections("series", { size: 500 }),
  ]);
  const { origin } = getSiteConfig(process.env);
  const pages = config.pages
    .filter((p) => p.enabled && p.body.length >= 200)
    .map((p) => "/" + p.key);
  const urls = [
    ...(articles.length ? ["/", "/latest"] : []),
    ...pages,
    ...(categories.length
      ? ["/knowledge", ...categories.map((item) => item.href)]
      : []),
    ...(topics.items.length
      ? [
          "/topics",
          ...topics.items.map((item) => collectionPath("topic", item.slug)),
        ]
      : []),
    ...(series.items.length
      ? [
          "/series",
          ...series.items.map((item) => collectionPath("series", item.slug)),
        ]
      : []),
    ...articles.map((row) => "/articles/" + encodeURIComponent(row.slug)),
  ];
  const xml = urls
    .map(
      (path) =>
        "<url><loc>" +
        (origin + path).replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</loc></url>",
    )
    .join("");
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      xml +
      "</urlset>",
    {
      headers: {
        "Content-Type": "application/xml",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
