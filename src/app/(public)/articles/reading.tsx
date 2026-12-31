import type { ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ChevronDown, List } from "lucide-react";
import {
  categoryHref,
  hasPublicUpdate,
  initials,
  readingOutline,
  readingVariant,
} from "@/lib/editorial/reading";
import { safeLink } from "@/lib/editorial/content";
import { collectionPath } from "@/lib/editorial/knowledge";
import type { renderPublishedDocument } from "@/server/editorial/render";
import type { readingFixture, readingSeries } from "@/server/editorial/reading";
import { displayDate, Photo, ResponsiveSources, Stories, type Story } from "../stories";
import { Share } from "../actions";
import { ReadingEnhancements } from "./enhancements";
import "./reading.css";

type Variant = ReturnType<typeof readingVariant>;
type Body = ReturnType<typeof renderPublishedDocument>;
type Match = NonNullable<Awaited<ReturnType<typeof readingFixture>>>;
type Series = NonNullable<Awaited<ReturnType<typeof readingSeries>>>;
type Portrait = Story["media"][number];

export function readingCrumbs(item: Story, variant: Variant) {
  return [
    { label: "Home", href: "/" },
    ...(variant === "guide"
      ? [{ label: "Knowledge Centre", href: "/knowledge" }]
      : []),
    { label: item.category.name, href: categoryHref(item.category.slug) },
  ];
}

export function Avatar({ name, photo }: { name: string; photo?: Portrait }) {
  return (
    <span className="reading-avatar" aria-hidden="true">
      {photo ? (
        <Image
          unoptimized
          width={48}
          height={48}
          alt=""
          src={"/media/" + photo.id + "/thumb.webp"}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function ArticleMasthead({
  item,
  variant,
  body,
}: {
  item: Story;
  variant: Variant;
  body: Body;
}) {
  const first = item.authors[0];
  const modified = hasPublicUpdate(item.publishedAt, item.modifiedAt);
  const opening = body.plainText.split("\n", 1)[0].trim();
  const standfirst =
    item.subtitle.trim() ||
    (item.excerpt.trim() !== opening ? item.excerpt.trim() : "");
  return (
    <header className="reading-masthead">
      <nav aria-label="Breadcrumb" className="reading-crumbs">
        <ol>
          {readingCrumbs(item, variant).map(({ label, href }) => (
            <li key={href}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ol>
      </nav>
      <a className="reading-category" href={categoryHref(item.category.slug)}>
        {item.category.name}
      </a>
      <h1>{item.title}</h1>
      {standfirst && <p className="reading-standfirst">{standfirst}</p>}
      <div className="reading-meta-row">
        <div className="reading-byline">
          {first && (
            <Avatar
              name={first.name}
              photo={item.media.find((a) => a.id === first.imageId)}
            />
          )}
          <div>
            {first && (
              <ul aria-label="Authors" className="reading-author-names">
                {item.authors.map((person) => (
                  <li key={person.id}>
                    <a href={"/authors/" + person.slug}>{person.name}</a>
                  </li>
                ))}
              </ul>
            )}
            <div className="reading-dates">
              <span>
                {modified && "Published "}
                <time dateTime={item.publishedAt}>
                  {displayDate(item.publishedAt)}
                </time>
              </span>
              {modified && (
                <span className="reading-updated">
                  Updated{" "}
                  <time dateTime={item.modifiedAt}>
                    {displayDate(item.modifiedAt)}
                  </time>
                </span>
              )}
              {body.wordCount > 0 && (
                <span>{body.readingMinutes} min read</span>
              )}
            </div>
          </div>
        </div>
        <Share url={item.url} title={item.title} />
      </div>
    </header>
  );
}

function ArticleCover({ item }: { item: Story }) {
  const image = item.media.find((asset) => asset.id === item.featuredImageId);
  if (!image) return null;
  const media = "/media/" + image.id;
  const caption = [image.caption, image.credit].filter(Boolean).join(" · ");
  const portrait = image.height > image.width;
  return (
    <figure className="reading-cover">
      <picture className={portrait ? "reading-portrait" : undefined}>
        <ResponsiveSources id={image.id} variants={image.variants} sizes="(max-width: 824px) calc(100vw - 32px), 760px" />
        {!image.variants?.length && !portrait && image.width > 512 && (
          <source
            media="(max-width: 520px)"
            srcSet={media + "/thumb.webp 1x, " + media + "/display.webp 2x"}
          />
        )}
        <Image
          unoptimized
          src={media + "/display.webp"}
          alt={item.featuredAlt || image.alt}
          width={image.width}
          height={image.height}
          loading="eager"
          fetchPriority="high"
        />
      </picture>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

const kickoffFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});
const statuses: Record<string, string> = {
  upcoming: "Scheduled",
  live: "In progress",
  completed: "Completed",
  postponed: "Postponed",
  cancelled: "Cancelled",
};
function MatchContext({ match }: { match: Match }) {
  function team(club: Match["home"], side: "home" | "away") {
    return (
      <a className={"reading-team " + side} href={"/teams/" + club.slug}>
        <span className="reading-crest" aria-hidden="true">
          {club.logoId ? (
            <Image
              unoptimized
              width={38}
              height={38}
              alt=""
              src={"/media/" + club.logoId + "/thumb.webp"}
            />
          ) : (
            initials(club.name)
          )}
        </span>
        {club.name}
      </a>
    );
  }
  return (
    <section className="reading-match" aria-label="Fixture context">
      <div className="reading-match-type">
        <h2>
          {match.type === "pre-match-analysis"
            ? "Pre-match analysis"
            : "Post-match analysis"}
        </h2>
        {statuses[match.status] && <span>{statuses[match.status]}</span>}
      </div>
      <div className="reading-teams">
        {team(match.home, "home")}
        <span className="reading-versus">
          <span className="sr-only">versus</span>
          <span aria-hidden="true">v</span>
        </span>
        {team(match.away, "away")}
      </div>
      <div className="reading-fixture-meta">
        <a href={"/competitions/" + match.competition.slug}>
          {match.competition.name}
        </a>
        {match.kickoff && (
          <time dateTime={match.kickoff.toISOString()}>
            {["postponed", "cancelled"].includes(match.status) &&
              "Listed kickoff "}
            {kickoffFormat.format(match.kickoff)} UTC
          </time>
        )}
        {[match.season, match.round, match.venue]
          .filter(Boolean)
          .map((value, index) => (
            <span key={index}>{value}</span>
          ))}
      </div>
    </section>
  );
}

function Contents({ outline }: { outline: ReturnType<typeof readingOutline> }) {
  return (
    <nav data-reading-toc aria-label="On this page">
      <ol>
        {outline.map(({ id, text, level }) => (
          <li key={id} data-level={level}>
            <a href={"#" + encodeURIComponent(id)}>{text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function SeriesList({ series }: { series: Series }) {
  return (
    <section className="reading-series">
      <h2>In this series</h2>
      <div>
        <header>
          <a href={"/series/" + series.slug}>{series.name}</a>
          {series.description && <p>{series.description}</p>}
        </header>
        <ol start={series.lessons[0]?.ordinal}>
          {series.lessons.map((lesson) => (
            <li key={lesson.slug}>
              {lesson.current ? (
                <span aria-current="page">{lesson.title}</span>
              ) : (
                <a href={"/articles/" + lesson.slug}>{lesson.title}</a>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function SeriesNavigation({ series }: { series: Series }) {
  const neighbors = [
    { label: "Previous article", lesson: series.previous, previous: true },
    { label: "Next article", lesson: series.next, previous: false },
  ];
  return (
    <nav className="reading-lessons" aria-label="Series lessons">
      {neighbors.map(
        ({ label, lesson, previous }) =>
          lesson && (
            <a key={label} href={"/articles/" + lesson.slug}>
              {previous && <ArrowLeft size={18} />}
              <span>
                <small>{label}</small>
                <strong>{lesson.title}</strong>
              </span>
              {!previous && <ArrowRight size={18} />}
            </a>
          ),
      )}
      <a className="reading-all-lessons" href={"/series/" + series.slug}>
        View the reading order in {series.name}
      </a>
    </nav>
  );
}

function AuthorSummary({ item }: { item: Story }) {
  if (!item.authors.length) return null;
  return (
    <section
      className="reading-authors"
      aria-label={
        item.authors.length === 1 ? "About the author" : "About the authors"
      }
    >
      {item.authors.map((person) => {
        const photo = item.media.find((asset) => asset.id === person.imageId);
        return (
          <div className="reading-author" key={person.id}>
            <Avatar name={person.name} photo={photo} />
            <div>
              <h2>{person.name}</h2>
              {person.biography && <p>{person.biography}</p>}
              {photo?.credit && (
                <p className="reading-credit">{photo.credit}</p>
              )}
            </div>
              <a href={"/authors/" + person.slug}>
                More from this author<span className="sr-only">, {person.name}</span>{" "}
                <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        );
      })}
    </section>
  );
}

function RailStories({ items, label }: { items: Story[]; label: string }) {
  return (
    <section className="reading-rail-stories">
      <h2>{label}</h2>
      {items.map((story) => (
        <div className="reading-rail-card" key={story.id}>
          <Photo item={story} thumbnail />
          <h3>
            <a href={story.url}>{story.title}</a>
          </h3>
        </div>
      ))}
    </section>
  );
}

function ArticleAttribution({ item }: { item: Story }) {
  return (
    <>
      {item.correction && (
        <aside className="reading-correction" aria-label="Correction">
          <h2>Correction</h2>
          <p>{item.correction}</p>
        </aside>
      )}
      {item.sources.length > 0 && (
        <section className="reading-sources">
          <h2>Sources</h2>
          <ul>
            {item.sources.map((source, index) => (
              <li key={index}>
                {safeLink(source.url) ? (
                  <a href={source.url}>{source.label}</a>
                ) : (
                  source.label
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function ArticleLayout({
  item,
  variant,
  body,
  match,
  series,
  topics,
  related,
  metadata,
  relatedLayout,
}: {
  item: Story;
  variant: Variant;
  body: Body;
  match: Match | null;
  series: Series | null;
  topics: { name: string; slug: string }[];
  related: Story[];
  metadata: ReactNode;
  relatedLayout?: "inherit" | "list";
}) {
  const outline = readingOutline(body.headings);
  const rail =
    variant === "editorial" && !outline.length
      ? related
          .filter((story) => story.category.id === item.category.id)
          .slice(0, 3)
      : [];
  const railIds = new Set(rail.map((story) => story.id));
  const bottom = related.filter((story) => !railIds.has(story.id)).slice(0, 3);
  const hasSidebar = Boolean(outline.length || series || rail.length);
  return (
    <>
      <article
        className="reading-frame"
        data-reading={variant}
        data-sidebar={hasSidebar}
      >
        {metadata}
        <ArticleMasthead item={item} variant={variant} body={body} />
        <div className="reading-column">
          {match && <MatchContext match={match} />}
          <ArticleCover item={item} />
          {outline.length > 0 && (
            <details className="reading-mobile-toc">
              <summary>
                <List size={18} /> On this page{" "}
                <ChevronDown className="reading-chevron" size={16} />
              </summary>
              <Contents outline={outline} />
            </details>
          )}
          <div
            id="article-prose"
            className="reading-prose"
            dangerouslySetInnerHTML={{ __html: body.html }}
          />
          <ArticleAttribution item={item} />
          {topics.length > 0 && (
            <nav className="reading-topics" aria-label="Article topics">
              {topics.map((topic) => (
                <a key={topic.slug} href={collectionPath("topic", topic.slug)}>
                  {topic.name}
                </a>
              ))}
            </nav>
          )}
          {series && (
            <>
              <div className="reading-mobile-series">
                <SeriesList series={series} />
              </div>
              <SeriesNavigation series={series} />
            </>
          )}
          <AuthorSummary item={item} />
        </div>
        {hasSidebar && (
          <aside
            className="reading-sidebar"
            data-compact={rail.length > 0}
            aria-label="Article navigation and context"
          >
            <div
              className="reading-sidebar-content"
              data-sticky={outline.length > 0 && outline.length <= 6 && !series}
            >
              {outline.length > 0 && (
                <div className="reading-sidebar-toc">
                  <h2>On this page</h2>
                  <Contents outline={outline} />
                </div>
              )}
              {series && <SeriesList series={series} />}
              {rail.length > 0 && (
                <RailStories
                  items={rail}
                  label={"More in " + item.category.name}
                />
              )}
            </div>
          </aside>
        )}
        <ReadingEnhancements
          trackProgress={outline.length > 0 || body.wordCount >= 650}
        />
      </article>
      {bottom.length > 0 && (
        <section className="reading-related">
          <h2>
            {variant === "analysis"
              ? "More match analysis"
              : variant === "guide"
                ? "Related reading"
                : "Related stories"}
          </h2>
          <Stories
            items={bottom}
            mode={relatedLayout === "list" ? "compact" : "reading"}
          />
        </section>
      )}
    </>
  );
}
