import { mainSitemap } from "@/server/search-inventory";
import { sitemapResponse } from "./response";
export const dynamic = "force-dynamic";
export async function GET() {
  return sitemapResponse(await mainSitemap());
}
