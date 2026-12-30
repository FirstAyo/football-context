import { searchDeployment } from "@/lib/search-policy";

export function GET(request: Request) {
  const site = searchDeployment();
  const publicHost = request.headers.get("x-identity-surface") === "public";
  const rules = site.enabled && publicHost
    ? "Allow: /\nSitemap: " + site.origin + "/sitemap.xml\n"
    : "Disallow: /\n";
  return new Response("User-agent: *\n" + rules, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
