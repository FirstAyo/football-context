import Link from "next/link";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { sql } from "drizzle-orm";
import {
  collectionPath,
  learningQuery,
  learningUrl,
  type LearningCollection,
} from "@/lib/editorial/knowledge";
import type { PublicQuery } from "@/lib/football/discovery";
import {
  allEducation,
  selectedLearningGuides,
  collectionCovers,
  educationArchiveKey,
  populatedEducationCategories,
  educationCategories,
  guides,
  latestLearningGuides,
  learningCollections,
  learningIdentity,
  learningScope,
  seriesCovers,
  seriesPage,
  seriesPageSize,
} from "@/server/editorial/knowledge";
import {
  loadSettings,
  type ReaderSettings,
} from "@/server/publication-settings";
import { BrowseNav, DiscoveryHeading, EmptyDiscovery } from "./discovery-ui";
import {
  articlePath,
  CollectionTiles,
  GuideCards,
  GuidePhoto,
  identityDescription,
  knowledgeLink,
  LearningFilters,
  LearningHeader,
  learningMetadata,
  LearningPager,
  LearningSchema,
  seriesLink,
  topicsLink,
} from "./learning-ui";
import { Reader } from "./stories";
import { searchDeployment } from "@/lib/search-policy";

const knowledgeTitle = "Knowledge Centre";
const knowledgeIntro =
  "Understand football through guides, tactics and context.";
const collectionInfo = {
  topic: {
    title: "Explore football topics",
    intro: "Find articles by the subject you want to understand.",
    search: "Find a topic",
    link: topicsLink,
  },
  series: {
    title: "Football series",
    intro: "Follow a subject through an editor’s reading order.",
    search: "Find a series",
    link: seriesLink,
  },
};

async function tiles(
  kind: LearningCollection,
  items: { id: string; slug: string; name: string; description: string }[],
  withCovers = false,
) {
  const ids = items.map(({ id }) => id);
  const [covers, representatives] = await Promise.all([
    withCovers ? collectionCovers(ids) : undefined,
    withCovers && kind === "series" ? seriesCovers(ids) : undefined,
  ]);
  return items.map((item) => ({
    href: collectionPath(kind, item.slug),
    label: item.name,
    description: item.description,
    cover: covers?.get(item.id) || representatives?.get(item.id)?.image,
  }));
}

export async function knowledgeMetadata() {
  const { presentation } = await loadSettings();
  return learningMetadata(
    presentation.knowledge?.title ?? knowledgeTitle,
    presentation.knowledge?.intro ?? knowledgeIntro,
    knowledgeLink.href,
    {},
    searchDeployment().enabled && (await populatedEducationCategories()).length > 0,
  );
}
export function KnowledgeLanding() {
  return <KnowledgeReader />;
}
export async function KnowledgeReader({
  website,
  theme,
}: {
  website?: ReaderSettings;
  theme?: "light" | "dark";
}) {
  const site = website ?? (await loadSettings());
  const { config, presentation } = site;
  const custom = presentation.knowledge;
  const title = custom?.title ?? knowledgeTitle;
  const intro = custom?.intro ?? knowledgeIntro;
  const feature = config.sections.find(
    (item) => item.key === "football-explained" && item.enabled && item.manual,
  );
  const preferred = [
    ...new Set(
      feature?.slugs
        .split(",")
        .map((slug) => slug.trim())
        .filter(Boolean) ?? [],
    ),
  ].slice(0, 9);
  async function featured() {
    if (custom?.featured.enabled === false)
      return { items: [], curated: false };
    if (custom?.featured.mode === "manual")
      return {
        items: await selectedLearningGuides(
          custom.featured.ids,
          custom.featured.limit,
        ),
        curated: true,
      };
    if (custom?.featured.mode === "automatic")
      return {
        ...(await guides(allEducation, {}, custom.featured.limit)),
        curated: false,
      };
    return latestLearningGuides(preferred);
  }
  async function collection(
    kind: "topic" | "series",
    block: NonNullable<typeof custom>["topics"] | undefined,
    size: number,
  ) {
    if (block?.enabled === false) return { items: [] };
    const ids = block?.mode === "manual" ? block.ids : undefined;
    return learningCollections(kind, {
      size: ids?.length ?? block?.limit ?? size,
      ids,
    });
  }
  const categoriesResult = educationCategories().then((allCategories) => custom
    ? custom.categories.flatMap((item) => {
        const found = allCategories.find((row) => row.key === item.key);
        return item.enabled && found ? [found] : [];
      })
    : allCategories);
  const [categories, seriesTiles, topicTiles, categoryCovers, latest] = await Promise.all([
    categoriesResult,
    collection("series", custom?.series, 3).then(({ items }) =>
      tiles("series", items.slice(0, custom?.series.limit ?? 3), true)),
    collection("topic", custom?.topics, 6).then(({ items }) =>
      tiles("topic", items.slice(0, custom?.topics.limit ?? 6))),
    categoriesResult.then((rows) => collectionCovers(rows.map(({ id }) => id))),
    featured(),
  ]);
  const blocks = {
    featured: latest.items.length > 0 && (
      <section key="featured" className="learning-block">
        <DiscoveryHeading
          title={latest.curated ? "Featured guides" : "Latest guides"}
        />
        <GuideCards items={latest.items} />
      </section>
    ),
    topics: topicTiles.length > 0 && (
      <section key="topics" className="learning-block">
        <DiscoveryHeading title="Explore topics" href="/topics" />
        <CollectionTiles items={topicTiles} />
      </section>
    ),
    series: seriesTiles.length > 0 && (
      <section key="series" className="learning-block">
        <DiscoveryHeading
          title="Learn in order"
          href="/series"
          linkLabel="View all series"
        />
        <CollectionTiles style="series" items={seriesTiles} />
      </section>
    ),
  };
  return (
    <Reader website={site} themeOverride={theme}>
      <div className="learning-page">
        <LearningHeader title={title} description={intro} hero>
          <nav
            aria-label="Browse the Knowledge Centre"
            className="learning-actions"
          >
            <Link href="/topics">
              Explore topics <ArrowRight size={17} />
            </Link>
            <Link href="/series">
              Browse series <ArrowRight size={17} />
            </Link>
          </nav>
        </LearningHeader>
        {categories.length > 0 && (
          <section
            className="learning-categories"
            aria-label="Educational categories"
          >
            <CollectionTiles
              style="category"
              items={categories.map((item) => ({
                href: item.href,
                label: item.name,
                description: item.description,
                cover: categoryCovers.get(item.id),
              }))}
            />
          </section>
        )}
        {(custom?.order ?? (["featured", "topics", "series"] as const)).map(
          (key) => blocks[key],
        )}
        {!Object.values(blocks).some(Boolean) && !custom && (
          <p className="learning-block">
            Guides will appear as they’re published.
          </p>
        )}
        {!website && (
          <LearningSchema
            title={title}
            path={knowledgeLink.href}
            items={latest.items}
          />
        )}
      </div>
    </Reader>
  );
}

const categoryDestination = cache(async (slug: string) => {
  const [categories, key] = await Promise.all([
    educationCategories(),
    educationArchiveKey(slug),
  ]);
  return {
    categories,
    item: categories.find((candidate) => candidate.key === key),
  };
});
const categoryTopics = cache((id: string) =>
  learningCollections("topic", {
    intersects: learningScope.category(id),
    size: 50,
  }),
);
const topicCategories = cache((id: string) =>
  educationCategories(learningScope.topic(id)),
);

export async function knowledgeCategoryMetadata(
  slug: string,
  raw: PublicQuery,
) {
  const { item } = await categoryDestination(slug);
  if (!item) notFound();
  const { q, topic, sort, page } = learningQuery(raw);
  const selected = (await categoryTopics(item.id)).items.find(
    (entry) => entry.slug === topic,
  );
  return learningMetadata(
    item.seoTitle || item.name,
    item.seoDescription || item.description,
    item.href,
    { q, topic: selected?.slug, sort, page },
    searchDeployment().enabled &&
      (await populatedEducationCategories()).some(({ id }) => id === item.id),
  );
}

export async function KnowledgeCategory({
  slug,
  raw,
  legacy,
}: {
  slug: string;
  raw: PublicQuery;
  legacy?: boolean;
}) {
  const { categories, item } = await categoryDestination(slug);
  if (!item) notFound();
  const { q, topic, sort, page } = learningQuery(raw);
  const scope = learningScope.category(item.id);
  const choices = await categoryTopics(item.id);
  const selected = choices.items.find((entry) => entry.slug === topic);
  const query = { q, topic: selected?.slug, sort, page };
  if (legacy && (slug !== item.key || item.key === "football-explained"))
    permanentRedirect(learningUrl(item.href, query));
  const [result, covers] = await Promise.all([
    guides(
      selected ? sql`${scope} and ${learningScope.topic(selected.id)}` : scope,
      query,
    ),
    collectionCovers([item.id]),
  ]);
  if (page > 1 && !result.items.length) notFound();
  const path = learningUrl(item.href, query);
  return (
    <Reader>
      <div className="learning-page">
        <LearningHeader
          title={item.name}
          description={identityDescription(item)}
          ancestors={[knowledgeLink]}
          hero
          photo={covers.get(item.id)}
        />
        <BrowseNav
          label="Educational categories"
          links={categories.map((category) => ({
            href: category.href,
            label: category.name,
            current: category.id === item.id,
          }))}
        />
        {choices.items.length > 0 && (
          <nav aria-label="Explore topics" className="learning-topic-links">
            <strong>Explore topics</strong>
            {choices.items.slice(0, 5).map((entry) => (
              <Link key={entry.id} href={collectionPath("topic", entry.slug)}>
                {entry.name}
              </Link>
            ))}
            <Link href="/topics">
              All topics <ArrowRight size={15} />
            </Link>
          </nav>
        )}
        <section className="learning-block">
          <DiscoveryHeading
            title={
              item.key === "football-explained"
                ? "All explainers"
                : "All articles"
            }
          />
          <LearningFilters
            path={item.href}
            query={query}
            label="Search this category"
            sort
            selector={{
              name: "topic",
              label: "Topics",
              choices: choices.items.map((entry) => ({
                value: entry.slug,
                label: entry.name,
              })),
            }}
          />
          <LearningResults
            items={result.items}
            path={item.href}
            filtered={Boolean(q || selected || page > 1)}
          />
          <LearningPager path={item.href} query={query} more={result.more} />
        </section>
        <LearningSchema
          title={item.name}
          path={path}
          ancestors={[knowledgeLink]}
          items={result.items}
        />
      </div>
    </Reader>
  );
}

function LearningResults({
  items,
  path,
  filtered,
}: {
  items: Awaited<ReturnType<typeof guides>>["items"];
  path: string;
  filtered: boolean;
}) {
  return items.length ? (
    <GuideCards items={items} />
  ) : (
    <EmptyDiscovery
      message={
        filtered
          ? "No articles match this selection."
          : "No articles have been published here yet."
      }
      href={filtered ? path : "/knowledge"}
      action={
        filtered ? "Clear search and filters" : "Explore the Knowledge Centre"
      }
    />
  );
}

export async function collectionDirectoryMetadata(
  kind: LearningCollection,
  raw: PublicQuery,
) {
  const { title, intro, link } = collectionInfo[kind];
  const { q, page } = learningQuery(raw);
  const eligible = searchDeployment().enabled && (await learningCollections(kind, { page })).items.length > 0;
  return learningMetadata(title, intro, link.href, { q, page }, eligible);
}

export async function CollectionDirectory({
  kind,
  raw,
}: {
  kind: LearningCollection;
  raw: PublicQuery;
}) {
  const { title, intro, search, link } = collectionInfo[kind];
  const { q, page } = learningQuery(raw);
  const query = { q, page };
  const { items, more } = await learningCollections(kind, query);
  if (page > 1 && !items.length) notFound();
  const collectionTiles = await tiles(kind, items, kind === "series");
  return (
    <Reader>
      <div className="learning-page">
        <LearningHeader
          title={title}
          description={intro}
          ancestors={[knowledgeLink]}
        />
        <LearningFilters path={link.href} query={query} label={search} />
        <div className="learning-directory-results">
          {items.length ? (
            <CollectionTiles items={collectionTiles} style={kind} />
          ) : (
            <EmptyDiscovery
              message={
                q || page > 1
                  ? "No collections match this selection."
                  : kind === "topic"
                    ? "Topics appear once they have published articles."
                    : "Series appear once they have published articles."
              }
              href={q || page > 1 ? link.href : "/knowledge"}
              action={
                q || page > 1 ? "Clear search" : "Explore the Knowledge Centre"
              }
            />
          )}
        </div>
        <LearningPager path={link.href} query={query} more={more} />
        <LearningSchema
          title={title}
          path={learningUrl(link.href, query)}
          ancestors={[knowledgeLink]}
        />
      </div>
    </Reader>
  );
}

export async function collectionDetailMetadata(
  kind: LearningCollection,
  slug: string,
  raw: PublicQuery,
) {
  const item = await learningIdentity(kind, slug);
  if (!item) return {};
  const { q, category, sort, page } = learningQuery(raw);
  const selected =
    kind === "topic"
      ? (await topicCategories(item.id)).find((entry) => entry.key === category)
      : undefined;
  return learningMetadata(
    item.seoTitle || item.name,
    item.seoDescription || identityDescription(item),
    collectionPath(kind, item.slug),
    kind === "series" ? { page } : { q, category: selected?.key, sort, page },
    true,
  );
}

export async function TopicDetail({
  slug,
  raw,
  legacy,
}: {
  slug: string;
  raw: PublicQuery;
  legacy?: boolean;
}) {
  const item = await learningIdentity("topic", slug);
  if (!item) notFound();
  const { q, category, sort, page } = learningQuery(raw);
  const path = collectionPath("topic", item.slug);
  const topic = learningScope.topic(item.id);
  const categories = await topicCategories(item.id);
  const categoryRow = categories.find((row) => row.key === category);
  const query = { q, category: categoryRow?.key, sort, page };
  if (legacy || item.slug !== slug) permanentRedirect(learningUrl(path, query));
  const [result, linkedSeries, otherTopics, covers] = await Promise.all([
    guides(
      categoryRow
        ? sql`${topic} and ${learningScope.category(categoryRow.id)}`
        : topic,
      query,
    ),
    learningCollections("series", { intersects: topic, size: 3 }),
    learningCollections("topic", {
      intersects: topic,
      exclude: item.id,
      size: 3,
    }),
    collectionCovers([item.id]),
  ]);
  if (page > 1 && !result.items.length) notFound();
  const [seriesTiles, topicTiles] = await Promise.all([
    tiles("series", linkedSeries.items),
    tiles("topic", otherTopics.items),
  ]);
  return (
    <Reader>
      <div className="learning-page">
        <LearningHeader
          title={item.name}
          description={identityDescription(item)}
          ancestors={[knowledgeLink, topicsLink]}
          hero
          photo={covers.get(item.id)}
        >
          <Link href="/topics" className="learning-action">
            <ArrowLeft size={17} /> All topics
          </Link>
        </LearningHeader>
        <section className="learning-block">
          <DiscoveryHeading title="All articles on this topic" />
          <LearningFilters
            path={path}
            query={query}
            label="Search this topic"
            sort
            selector={{
              name: "category",
              label: "Categories",
              choices: categories.map((row) => ({
                value: row.key,
                label: row.name,
              })),
            }}
          />
          <LearningResults
            items={result.items}
            path={path}
            filtered={Boolean(q || categoryRow || page > 1)}
          />
          <LearningPager path={path} query={query} more={result.more} />
        </section>
        {linkedSeries.items.length > 0 && (
          <section className="learning-block">
            <DiscoveryHeading
              title="Learn in order"
              href="/series"
              linkLabel="View all series"
            />
            <CollectionTiles style="series" items={seriesTiles} />
          </section>
        )}
        {otherTopics.items.length > 0 && (
          <section className="learning-block">
            <DiscoveryHeading title="Related topics" href="/topics" />
            <CollectionTiles items={topicTiles} />
          </section>
        )}
        <LearningSchema
          title={item.name}
          path={learningUrl(path, query)}
          ancestors={[knowledgeLink, topicsLink]}
          items={result.items}
        />
      </div>
    </Reader>
  );
}

export async function SeriesDetail({
  slug,
  raw,
}: {
  slug: string;
  raw: PublicQuery;
}) {
  const item = await learningIdentity("series", slug);
  if (!item) notFound();
  const { page } = learningQuery(raw);
  const path = collectionPath("series", item.slug);
  if (item.slug !== slug) permanentRedirect(learningUrl(path, { page }));
  const [sequence, topics, moreSeries, covers] = await Promise.all([
    seriesPage(item.id, page),
    learningCollections("topic", {
      intersects: learningScope.series(item.id),
      size: 3,
    }),
    learningCollections("series", { exclude: item.id, size: 3 }),
    collectionCovers([item.id]),
  ]);
  if (!sequence.first || !sequence.items.length) notFound();
  const offset = (page - 1) * seriesPageSize;
  const related = topics.items.length > 0 || moreSeries.items.length > 0;
  const [topicTiles, seriesTiles] = await Promise.all([
    tiles("topic", topics.items),
    tiles("series", moreSeries.items),
  ]);
  return (
    <Reader>
      <div className="learning-page">
        <LearningHeader
          title={item.name}
          description={identityDescription(item)}
          ancestors={[knowledgeLink, seriesLink]}
          hero
          photo={covers.get(item.id) || sequence.first.image}
        >
          <Link
            className="learning-action learning-start"
            href={articlePath(sequence.first.slug)}
          >
            Start reading <ArrowRight size={18} />
          </Link>
        </LearningHeader>
        <div
          className="learning-block learning-sequence"
          data-related={related}
        >
          <section>
            <DiscoveryHeading title="Reading order" />
            {sequence.items.length ? (
              <ol start={offset + 1} className="learning-order">
                {sequence.items.map((article, index) => (
                  <li key={article.slug}>
                    <span className="learning-ordinal" aria-hidden="true">
                      {offset + index + 1}.
                    </span>
                    {article.image && <GuidePhoto item={article} thumbnail />}
                    <div>
                      <p className="learning-meta">{article.category.name}</p>
                      <h3>
                        <Link href={articlePath(article.slug)} prefetch={false}>
                          {article.title}
                        </Link>
                      </h3>
                      {article.excerpt && (
                        <p className="learning-row-excerpt">
                          {article.excerpt}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyDiscovery
                message="No articles on this page."
                href={path}
                action="Return to the reading order"
              />
            )}
            <LearningPager path={path} query={{ page }} more={sequence.more} />
          </section>
          {related && (
            <aside aria-label="Related learning" className="learning-related">
              {topics.items.length > 0 && (
                <section>
                  <DiscoveryHeading title="Related topics" />
                  <CollectionTiles items={topicTiles} />
                </section>
              )}
              {moreSeries.items.length > 0 && (
                <section>
                  <DiscoveryHeading title="More series" href="/series" />
                  <CollectionTiles style="series" items={seriesTiles} />
                </section>
              )}
            </aside>
          )}
        </div>
        <LearningSchema
          title={item.name}
          path={learningUrl(path, { page })}
          ancestors={[knowledgeLink, seriesLink]}
          items={sequence.items}
        />
      </div>
    </Reader>
  );
}
