import { articleRoutes, collectionRoutes, sitemapPageSize, sitemapXml } from "@/server/search-inventory";
import { sitemapResponse } from "../response";
export async function GET(_: Request, { params }: { params: Promise<{ part: string }> }) {
  const { part } = await params;
  if (part === "collections.xml") return sitemapResponse(sitemapXml(await collectionRoutes()));
  if (!/^[1-9]\d{0,4}\.xml$/.test(part)) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const entries = await articleRoutes((Number(part.slice(0, -4)) - 1) * sitemapPageSize);
  return entries.length ? sitemapResponse(sitemapXml(entries)) : new Response(null, {
    status: 404, headers: { "Cache-Control": "no-store" },
  });
}
