import { searchDeployment } from "@/lib/search-policy";
export function sitemapResponse(xml: string) {
  return new Response(xml, { headers: {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "no-store",
    ...(!searchDeployment().enabled && { "X-Robots-Tag": "noindex" }),
  } });
}
