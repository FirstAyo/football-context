import { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import {
  publishedContent,
  publishedRedirect,
} from "@/server/editorial/published";
import {
  readingFixture,
  readingSeries,
  relatedReading,
} from "@/server/editorial/reading";
import { renderPublishedDocument } from "@/server/editorial/render";
import { readingVariant } from "@/lib/editorial/reading";
import {
  loadSettings,
  type ReaderSettings,
} from "@/server/publication-settings";
import {
  activeArticleTopics,
  publishedEducationKey,
} from "@/server/editorial/knowledge";
import { Reader } from "../stories";
import { ArticleLayout, readingCrumbs } from "./reading";

type Props = { params: Promise<{ slug: string }> };

const read = cache(async (slug: string) => {
  if (!slug || slug.length > 140) notFound();
  const [item] = await publishedContent({ slug });
  if (item) return item;
  const redirect = await publishedRedirect(slug);
  if (redirect) permanentRedirect(redirect.url);
  notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await read((await params).slug);
  const title = item.seo.title || item.title;
  const description =
    item.seo.description || item.excerpt || item.subtitle || undefined;
  const social =
    item.media.find((asset) => asset.id === item.socialImageId) ??
    item.media.find((asset) => asset.id === item.featuredImageId);
  const socialTitle = item.seo.socialTitle || title;
  const socialDescription = item.seo.socialDescription || description;
  return {
    title,
    description,
    alternates: { canonical: item.url },
    openGraph: {
      type: "article",
      title: socialTitle,
      description: socialDescription,
      url: item.url,
      publishedTime: item.publishedAt,
      modifiedTime: item.modifiedAt,
      authors: item.authors.map(
        (person) => new URL("/authors/" + person.slug, item.url).href,
      ),
      ...(social && {
        images: [
          {
            url: social.url,
            width: social.width,
            height: social.height,
            alt: social.alt,
          },
        ],
      }),
    },
    twitter: {
      card: social ? "summary_large_image" : "summary",
      title: socialTitle,
      description: socialDescription,
      ...(social && { images: [social.url] }),
    },
  };
}

export async function ArticleReader({
  slug,
  website,
  theme,
}: {
  slug: string;
  website?: ReaderSettings;
  theme?: "light" | "dark";
}) {
  const published = await read(slug);
  const stableCategory = publishedEducationKey(published.category.id);
  const item = stableCategory
    ? {
        ...published,
        category: { ...published.category, slug: stableCategory },
      }
    : published;
  const variant = readingVariant(item.category.slug, item.football?.fixtures);
  const now = new Date();
  const [match, series, site, topics] = await Promise.all([
    variant === "analysis" ? readingFixture(item) : null,
    variant === "guide" ? readingSeries(item, now) : null,
    website ?? loadSettings(),
    variant === "guide" ? activeArticleTopics(item.collections) : [],
  ]);
  const { config, presentation } = site;
  const related = await relatedReading(
    item,
    series?.lessons.map((lesson) => lesson.slug) ?? [],
    now,
  );
  const body = renderPublishedDocument(item.body, item.media);
  const cover = item.media.find((asset) => asset.id === item.featuredImageId);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["football-news", "transfer-news", "injury-updates"].includes(
          item.category.slug,
        )
          ? "NewsArticle"
          : "Article",
        mainEntityOfPage: item.url,
        url: item.url,
        headline: item.title,
        description: item.excerpt || item.subtitle || undefined,
        datePublished: item.publishedAt,
        dateModified: item.modifiedAt,
        articleSection: item.category.name,
        publisher: {
          "@type": "Organization",
          name: config.name,
          url: new URL("/", item.url).href,
        },
        author: item.authors.length
          ? item.authors.map((person) => ({
              "@type": "Person",
              name: person.name,
              url: new URL("/authors/" + person.slug, item.url).href,
            }))
          : undefined,
        image: cover?.url,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          ...readingCrumbs(item, variant),
          { label: item.title, href: item.url },
        ].map(({ label, href }, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: label,
          item: new URL(href, item.url).href,
        })),
      },
    ],
  };
  return (
    <Reader website={site} themeOverride={theme}>
      <ArticleLayout
        item={item}
        variant={variant}
        body={body}
        match={match}
        series={series}
        topics={topics}
        related={related}
        relatedLayout={presentation.related}
        metadata={
          !website && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
              }}
            />
          )
        }
      />
    </Reader>
  );
}
