import { HomeReader } from "./home-reader";
import { loadSettings } from "@/server/publication-settings";
import { publishedContent } from "@/server/editorial/published";
import { defaultSocialAsset, pageMetadata } from "@/server/search-metadata";
import { canonicalPage } from "@/lib/search-policy";
import { publisherSchema, serializeSchema } from "@/server/search-schema";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const [site, sample, image] = await Promise.all([
    loadSettings(), publishedContent({ size: 1 }), defaultSocialAsset(),
  ]);
  const metadata = pageMetadata(site.config.name, site.config.description, "/", sample.length > 0);
  return {
    ...metadata,
    title: { absolute: site.config.name },
    ...(image && { openGraph: { ...metadata.openGraph, images: [image] },
      twitter: { card: "summary_large_image" as const, images: [image.url] } }),
  };
}
export default async function Home() {
  const site = await loadSettings();
  const publisher = publisherSchema(site);
  const url = canonicalPage("/");
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeSchema({
      "@context": "https://schema.org",
      "@graph": [publisher, { "@type": "WebSite", "@id": url + "#website", url, name: site.config.name, inLanguage: "en", publisher: { "@id": publisher["@id"] } }],
    }) }} />
    <HomeReader website={site} />
  </>;
}
