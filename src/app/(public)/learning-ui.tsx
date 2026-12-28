import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { getSiteConfig } from "@/lib/site-config";
import { hasPublicUpdate } from "@/lib/editorial/reading";
import { learningUrl, type LearningQuery } from "@/lib/editorial/knowledge";
import type { GuideCard, GuideImage } from "@/server/editorial/knowledge";
import { Crumbs, discoveryMetadata, Pager } from "./discovery-ui";
import { displayDate, Photo, Pitch } from "./stories";
import "./learning.css";

export type LearningLink = { href: string; label: string };
export const knowledgeLink = { href: "/knowledge", label: "Knowledge Centre" };
export const topicsLink = { href: "/topics", label: "Topics" };
export const seriesLink = { href: "/series", label: "Series" };
export const articlePath = (slug: string) =>
  "/articles/" + encodeURIComponent(slug);
export const identityDescription = (item: {
  introduction: string;
  description: string;
}) => item.introduction || item.description;

export function learningMetadata(
  title: string,
  description: string,
  path: string,
  query: Partial<LearningQuery> = {},
) {
  return {
    ...discoveryMetadata(
      query.page && query.page > 1 ? title + " · Page " + query.page : title,
      description,
      learningUrl(path, query),
    ),
    robots: { index: false, follow: false },
  };
}

export function LearningHeader({
  title,
  description,
  ancestors,
  hero,
  photo,
  children,
}: {
  title: string;
  description?: string;
  ancestors?: LearningLink[];
  hero?: boolean;
  photo?: GuideImage | null;
  children?: React.ReactNode;
}) {
  return (
    <>
      <Crumbs title={title} ancestors={ancestors} />
      <header className={hero ? "learning-hero" : "learning-heading"}>
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
          {children}
        </div>
        {hero &&
          (photo ? (
            <LearningPhoto image={photo} category={title} />
          ) : (
            <Pitch />
          ))}
      </header>
    </>
  );
}

export function LearningSchema({
  title,
  path,
  ancestors = [],
  items,
}: {
  title: string;
  path: string;
  ancestors?: LearningLink[];
  items?: GuideCard[];
}) {
  const origin = getSiteConfig(process.env).origin;
  const crumbs = [
    { href: "/", label: "Home" },
    ...ancestors,
    { href: path, label: title },
  ];
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map(({ href, label }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: label,
          item: origin + href,
        })),
      },
      {
        "@type": "CollectionPage",
        name: title,
        url: origin + path,
        ...(items?.length
          ? {
              mainEntity: {
                "@type": "ItemList",
                itemListElement: items.map((item, index) => ({
                  "@type": "ListItem",
                  position: index + 1,
                  url: origin + articlePath(item.slug),
                })),
              },
            }
          : {}),
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replaceAll("<", "\\u003c"),
      }}
    />
  );
}

export function LearningFilters({
  path,
  query,
  label,
  selector,
  sort,
}: {
  path: string;
  query: Partial<LearningQuery>;
  label: string;
  selector?: {
    label: string;
    name: "topic" | "category";
    choices: { label: string; value: string }[];
  };
  sort?: boolean;
}) {
  return (
    <form
      className="discover-form learning-form"
      action={path}
      aria-label={label}
    >
      <label className="discover-search">
        <Search aria-hidden="true" size={18} />
        <input
          name="q"
          type="search"
          aria-label={label}
          placeholder={label}
          defaultValue={query.q}
          maxLength={100}
        />
      </label>
      {selector && selector.choices.length > 0 && (
        <select
          aria-label={selector.label}
          name={selector.name}
          defaultValue={query[selector.name] || ""}
        >
          <option value="">All {selector.label.toLowerCase()}</option>
          {selector.choices.map(({ label, value }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
      {sort && (
        <select
          aria-label="Sort articles"
          name="sort"
          defaultValue={query.sort || ""}
        >
          <option value="">Newest first</option>
          <option value="updated">Recently updated</option>
        </select>
      )}
      <button type="submit">Apply</button>
      {(query.q ||
        query.topic ||
        query.category ||
        query.sort ||
        (query.page ?? 1) > 1) && (
        <Link className="discover-reset learning-action" href={path}>
          Reset
        </Link>
      )}
    </form>
  );
}

export function LearningPager({
  path,
  query,
  more,
}: {
  path: string;
  query: Partial<LearningQuery> & { page: number };
  more: boolean;
}) {
  return (
    <Pager
      page={query.page}
      more={more}
      href={(page) => learningUrl(path, { ...query, page })}
    />
  );
}

export function GuidePhoto({
  item,
  thumbnail,
}: {
  item: GuideCard;
  thumbnail?: boolean;
}) {
  return (
    <LearningPhoto
      image={item.image}
      category={item.category.name}
      thumbnail={thumbnail}
    />
  );
}

function LearningPhoto({
  image,
  category,
  thumbnail,
}: {
  image: GuideImage | null;
  category: string;
  thumbnail?: boolean;
}) {
  return (
    <Photo
      item={{
        featuredImageId: image?.id ?? null,
        featuredAlt: image?.alt ?? "",
        category: { name: category },
        media: image ? [image] : [],
      }}
      thumbnail={thumbnail}
    />
  );
}

export function GuideCards({ items }: { items: GuideCard[] }) {
  return (
    <div className="learning-grid">
      {items.map((item) => (
        <article className="learning-card" key={item.slug}>
          <GuidePhoto item={item} />
          <div className="learning-meta">
            <span>{item.category.name}</span>
            <time
              dateTime={
                hasPublicUpdate(item.publishedAt, item.modifiedAt)
                  ? item.modifiedAt
                  : item.publishedAt
              }
            >
              {hasPublicUpdate(item.publishedAt, item.modifiedAt)
                ? "Updated "
                : ""}
              {displayDate(
                hasPublicUpdate(item.publishedAt, item.modifiedAt)
                  ? item.modifiedAt
                  : item.publishedAt,
              )}
            </time>
          </div>
          <h3>
            <Link href={articlePath(item.slug)} prefetch={false}>
              {item.title}
            </Link>
          </h3>
          {item.excerpt && <p>{item.excerpt}</p>}
        </article>
      ))}
    </div>
  );
}

export function CollectionTiles({
  items,
  style = "topic",
}: {
  items: (LearningLink & { description: string; cover?: GuideImage | null })[];
  style?: "category" | "topic" | "series";
}) {
  return (
    <div className="learning-grid" data-tiles={style}>
      {items.map((item) => (
        <article className="learning-collection" key={item.href}>
          {item.cover && (
            <LearningPhoto image={item.cover} category={item.label} />
          )}
          <Link href={item.href} prefetch={false}>
            {style === "category" && <BookOpen size={21} aria-hidden="true" />}
            <span>
              <strong>{item.label}</strong>
              {item.description && (
                <span className="learning-tile-description">
                  {item.description}
                </span>
              )}
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </article>
      ))}
    </div>
  );
}
