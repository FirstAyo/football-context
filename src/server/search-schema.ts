import "server-only";
import { canonicalPage } from "@/lib/search-policy";
import type { ReaderSettings } from "@/server/publication-settings";
import type { publishedContent } from "@/server/editorial/published";

type Article = Awaited<ReturnType<typeof publishedContent>>[number];
type Reference = { "@id": string };
type Person = { "@type": "Person"; name: string; url?: string };
type Trail = readonly { label: string; href: string }[];

export function publisherSchema(site: ReaderSettings) {
  const url = canonicalPage("/");
  return {
    "@type": "Organization" as const,
    "@id": url + "#publisher",
    name: site.config.name,
    url,
    ...(site.presentation.social.length && {
      sameAs: site.presentation.social.map(({ url }) => url),
    }),
  };
}

export function articleSchema(item: Article, site: ReaderSettings, trail: Trail, coverUrl?: string) {
  const publisher = publisherSchema(site);
  const articleType = ["football-news", "transfer-news", "injury-updates"].includes(item.category.slug)
    ? "NewsArticle" : "Article";
  const author: Person[] = item.authors.map(({ name, slug }) => ({
    "@type": "Person",
    name,
    ...(slug && { url: canonicalPage("/authors/" + encodeURIComponent(slug)) }),
  }));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": articleType,
        "@id": item.url + "#article",
        mainEntityOfPage: item.url,
        url: item.url,
        headline: item.title,
        description: item.excerpt || item.subtitle || undefined,
        datePublished: item.publishedAt,
        dateModified: item.modifiedAt,
        inLanguage: "en",
        articleSection: item.category.name,
        publisher: { "@id": publisher["@id"] } satisfies Reference,
        author: author.length ? author : undefined,
        image: coverUrl,
      },
      {
        "@type": "BreadcrumbList",
        "@id": item.url + "#breadcrumbs",
        itemListElement: trail.map(({ label, href }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: label,
          item: new URL(href, item.url).href,
        })),
      },
      publisher,
    ],
  };
}

export function serializeSchema(value: object) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replaceAll(String.fromCharCode(0x2028), "\\u2028")
    .replaceAll(String.fromCharCode(0x2029), "\\u2029");
}
