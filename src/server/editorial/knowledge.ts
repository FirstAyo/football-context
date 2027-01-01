import "server-only";
import { cache } from "react";
import { and, asc, eq, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import {
  educationKey,
  educationKeys,
  educationPath,
  type LearningCollection,
  type LearningQuery,
} from "@/lib/editorial/knowledge";
import { editorialDb as db } from "./db";
import { article, collection, mediaAsset, mediaVariants } from "./schema";
import type { Rendition } from "@/lib/image-variants";
import { seedId } from "./seeds";
import {
  publication,
  workflow,
  type PublishedDocument,
} from "./workflow-schema";

export const learningPageSize = 9;
export const seriesPageSize = 6;
const categoryId = (key: (typeof educationKeys)[number]) =>
  seedId("category:" + key);
export function publishedEducationKey(id: string) {
  return educationKeys.find((key) => categoryId(key) === id);
}
const editions = sql`from ${workflow}
  join ${article} on ${article.id}=${workflow.articleId}
  join ${publication} on ${publication.id}=${workflow.publishedId}`;
const eligible = (now: Date) =>
  and(
    isNull(article.archivedAt),
    isNull(article.deletedAt),
    lte(publication.publishedAt, now),
  );
const snapshotCategory = sql`${publication.document}->'category'->>'id'`;
const recent = sql`${publication.publishedAt} desc, ${publication.id} desc`;
const seriesOrder = sql`chapter.position, ${recent}`;

function membership(kind: LearningCollection, id: string | SQL) {
  return sql`${publication.document} @> jsonb_build_object('collections',
    jsonb_build_array(jsonb_build_object('kind', ${kind}::text, 'id', ${id}::text)))`;
}

function chapter(id: string | SQL) {
  return sql`join lateral (
    select (member->>'position')::int as position
    from jsonb_array_elements(${publication.document}->'collections') member
    where member->>'kind'='series' and member->>'id'=${id}
      and member->>'position' is not null
    limit 1
  ) chapter on true`;
}

function publicMembership(kind: LearningCollection, scope: SQL, now: Date) {
  return sql`exists (select 1 ${editions}
    where ${eligible(now)} and ${membership(kind, sql`${collection.id}`)} and ${scope})`;
}

const identity = {
  id: collection.id,
  name: collection.name,
  slug: collection.slug,
  description: collection.description,
  introduction: collection.introduction,
  seoTitle: collection.seoTitle,
  seoDescription: collection.seoDescription,
};
export type LearningIdentity = Pick<
  typeof collection.$inferSelect,
  keyof typeof identity
>;

export const educationCategories = cache(async (intersects?: SQL) => {
  const seeds = educationKeys.map(categoryId);
  const rows = await db
    .select(identity)
    .from(collection)
    .where(
      and(
        eq(collection.kind, "category"),
        isNull(collection.archivedAt),
        inArray(collection.id, seeds),
        intersects
          ? sql`exists (select 1 ${editions} where ${eligible(new Date())}
        and ${snapshotCategory}=${collection.id}::text and ${intersects})`
          : undefined,
      ),
    );
  return educationKeys.flatMap((key) => {
    const row = rows.find(({ id }) => id === categoryId(key));
    return row ? [{ ...row, key, href: educationPath(key) }] : [];
  });
});

export const populatedEducationCategories = cache(() =>
  educationCategories(sql`true`),
);

export const educationArchiveKey = cache(async (slug: string) => {
  const stable = educationKey(slug);
  if (stable) return stable;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 140)
    return undefined;
  const seeds = educationKeys.map(categoryId);
  const [row] = await db
    .select({ id: collection.id })
    .from(collection)
    .where(
      and(
        eq(collection.kind, "category"),
        inArray(collection.id, seeds),
        sql`(${collection.slug}=${slug} or exists (select 1 ${editions}
      where ${eligible(new Date())} and ${snapshotCategory}=${collection.id}::text
        and ${publication.document}->'category'->>'slug'=${slug}))`,
        sql`not exists (select 1 from editorial_collection other
      where other.kind='category' and other.slug=${slug} and other.id<>${collection.id})`,
      ),
    )
    .orderBy(asc(collection.id))
    .limit(1);
  return row ? publishedEducationKey(row.id) : undefined;
});

export const learningIdentity = cache(
  async (kind: LearningCollection, slug: string) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 140)
      return null;
    const now = new Date();
    const [row] = await db
      .select(identity)
      .from(collection)
      .where(
        and(
          eq(collection.kind, kind),
          isNull(collection.archivedAt),
          sql`(${collection.slug}=${slug} or ${publicMembership(
            kind,
            sql`exists (select 1 from jsonb_array_elements(${publication.document}->'collections') historical
        where historical->>'kind'=${kind} and historical->>'id'=${collection.id}::text
          and historical->>'slug'=${slug})`,
            now,
          )})`,
          publicMembership(kind, sql`true`, now),
        ),
      )
      .orderBy(sql`(${collection.slug}=${slug}) desc`, asc(collection.id))
      .limit(1);
    return row ?? null;
  },
);

function literalMatch(query: string) {
  return "%" + query.replace(/[\\%_]/g, "\\$&") + "%";
}

export async function learningCollections(
  kind: LearningCollection,
  options: {
    q?: string;
    page?: number;
    size?: number;
    intersects?: SQL;
    exclude?: string;
    ids?: string[];
  } = {},
  now = new Date(),
) {
  const {
    q,
    page = 1,
    size = learningPageSize,
    intersects,
    exclude,
    ids,
  } = options;
  const rows = await db
    .select(identity)
    .from(collection)
    .where(
      and(
        eq(collection.kind, kind),
        isNull(collection.archivedAt),
        ids ? inArray(collection.id, ids) : undefined,
        exclude ? sql`${collection.id}<>${exclude}` : undefined,
        q
          ? sql`(${collection.name} ilike ${literalMatch(q)} or ${collection.slug} ilike ${literalMatch(q)}
      or ${collection.description} ilike ${literalMatch(q)})`
          : undefined,
        publicMembership(kind, intersects ?? sql`true`, now),
      ),
    )
    .orderBy(asc(collection.position), asc(collection.name), asc(collection.id))
    .limit(size + 1)
    .offset((page - 1) * size);
  if (ids) rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return { items: rows.slice(0, size), more: rows.length > size };
}

export type GuideImage = Pick<
  PublishedDocument["media"][number],
  "id" | "alt" | "credit" | "license"
> & { variants?: Rendition[] };
export async function collectionCovers(ids: string[], now = new Date()) {
  if (!ids.length) return new Map<string, GuideImage>();
  const rows = await db
    .select({
      owner: collection.id,
      id: mediaAsset.id,
      alt: mediaAsset.alt,
      credit: mediaAsset.credit,
      license: mediaAsset.license,
      variants: mediaVariants.items,
    })
    .from(collection)
    .innerJoin(mediaAsset, eq(mediaAsset.id, collection.featuredImageId))
    .leftJoin(mediaVariants, and(eq(mediaVariants.assetId, mediaAsset.id), eq(mediaVariants.state, "ready")))
    .where(
      and(
        inArray(collection.id, ids),
        isNull(collection.archivedAt),
        eq(mediaAsset.state, "ready"),
        isNull(mediaAsset.archivedAt),
        sql`exists (select 1 ${editions} where ${eligible(now)}
        and ${publication.document}->'media' @> jsonb_build_array(jsonb_build_object('id', ${mediaAsset.id}::text))
        and (case ${collection.kind}
          when 'category' then ${snapshotCategory}=${collection.id}::text
          when 'topic' then ${membership("topic", sql`${collection.id}`)}
          when 'series' then ${membership("series", sql`${collection.id}`)}
          else false end))`,
      ),
    );
  return new Map(rows.map(({ owner, variants, ...media }) => [owner, { ...media, variants: variants ?? undefined }]));
}

export type GuideCard = Pick<
  PublishedDocument,
  "title" | "slug" | "excerpt" | "category"
> & {
  image: GuideImage | null;
  publishedAt: string;
  modifiedAt: string;
};
const cardFields = sql`
  ${publication.document}->>'slug' as slug,
  ${publication.document}->>'title' as title,
  ${publication.document}->>'excerpt' as excerpt,
  ${publication.document}->'category' as category,
  ${publication.firstPublishedAt} as "publishedAt",
  ${publication.modifiedAt} as "modifiedAt",
  (select jsonb_build_object('id', image->>'id',
    'alt', coalesce(nullif(${publication.document}->>'featuredAlt', ''), image->>'alt'),
    'credit', image->>'credit', 'license', image->>'license', 'variants', coalesce(${mediaVariants.items},'[]'::jsonb))
    from jsonb_array_elements(${publication.document}->'media') image
    join ${mediaAsset} on ${mediaAsset.id}::text=image->>'id' and ${mediaAsset.state}='ready'
    left join ${mediaVariants} on ${mediaVariants.assetId}=${mediaAsset.id} and ${mediaVariants.state}='ready'
    where image->>'id'=${publication.document}->>'featuredImageId' limit 1) as image`;
type CardRow = Omit<GuideCard, "publishedAt" | "modifiedAt"> & {
  publishedAt: string | Date;
  modifiedAt: string | Date;
};
function toCard({
  slug,
  title,
  excerpt,
  category,
  image,
  publishedAt,
  modifiedAt,
}: CardRow): GuideCard {
  return {
    slug,
    title,
    excerpt,
    category,
    image,
    publishedAt: new Date(publishedAt).toISOString(),
    modifiedAt: new Date(modifiedAt).toISOString(),
  };
}

export const learningScope = {
  category: (id: string) => sql`${snapshotCategory}=${id}`,
  topic: (id: string) => membership("topic", id),
  series: (id: string) => membership("series", id),
};
export const allEducation = sql`${snapshotCategory} in (${sql.join(
  educationKeys.map((key) => sql`${categoryId(key)}`),
  sql`, `,
)}) and exists (select 1 from ${collection} where ${collection.id}::text=${snapshotCategory} and ${collection.archivedAt} is null)`;

export async function guides(
  scope: SQL,
  query: Partial<LearningQuery> = {},
  size = learningPageSize,
  now = new Date(),
) {
  const page = query.page ?? 1;
  const term = query.q
    ? sql`and to_tsvector('simple', concat_ws(' ', ${publication.document}->>'title',
        ${publication.document}->>'excerpt')) @@ plainto_tsquery('simple', ${query.q})`
    : sql``;
  const rows = await db.execute<CardRow>(sql`
    select ${cardFields} ${editions}
    where ${eligible(now)} and ${scope} ${term}
    order by ${query.sort === "updated" ? sql`${publication.modifiedAt} desc,` : sql``} ${recent}
    limit ${size + 1} offset ${(page - 1) * size}`);
  return {
    items: rows.rows.slice(0, size).map(toCard),
    more: rows.rows.length > size,
  };
}

export async function selectedLearningGuides(ids: string[], limit: number) {
  if (!ids.length) return [];
  const rows = await db.execute<CardRow>(sql`
    select ${cardFields} ${editions} where ${eligible(new Date())} and ${allEducation}
    and ${article.id}::text in (select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))
    order by array_position(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)),${article.id}::text)
    limit ${limit}`);
  return rows.rows.map(toCard);
}

export async function latestLearningGuides(
  preferred: string[],
  now = new Date(),
) {
  const selected = preferred.length
    ? (
        await db.execute<CardRow>(sql`
        select ${cardFields} ${editions}
        where ${eligible(now)} and ${allEducation}
          and ${publication.document}->>'slug' in (${sql.join(
            preferred.map((slug) => sql`${slug}`),
            sql`, `,
          )})
        order by array_position(array[${sql.join(
          preferred.map((slug) => sql`${slug}::text`),
          sql`, `,
        )}],
          ${publication.document}->>'slug')
        limit 3`)
      ).rows.map(toCard)
    : [];
  return selected.length
    ? { items: selected, curated: true }
    : { ...(await guides(allEducation, {}, 3, now)), curated: false };
}

export async function seriesCovers(ids: string[], now = new Date()) {
  if (!ids.length) return new Map<string, GuideCard>();
  const { rows } = await db.execute<CardRow & { series_id: string }>(sql`
    select requested.series_id, cover.*
    from unnest(array[${sql.join(
      ids.map((id) => sql`${id}::text`),
      sql`, `,
    )}]) requested(series_id)
    cross join lateral (
      select ${cardFields} ${editions} ${chapter(sql`requested.series_id`)}
      where ${eligible(now)} and ${membership("series", sql`requested.series_id`)}
      order by ${seriesOrder} limit 1
    ) cover`);
  return new Map(rows.map((item) => [item.series_id, toCard(item)]));
}

export async function seriesPage(id: string, page: number, now = new Date()) {
  const size = seriesPageSize;
  const rows = await db.execute<CardRow & { is_first: boolean }>(sql`
    (select ${cardFields}, false as is_first, chapter.position as slot,
      ${publication.publishedAt} as activated, ${publication.id} as edition ${editions} ${chapter(id)}
      where ${eligible(now)} and ${membership("series", id)}
      order by ${seriesOrder}
      limit ${size + 1} offset ${(page - 1) * size})
    union all
    (select ${cardFields}, true as is_first, chapter.position as slot,
      ${publication.publishedAt} as activated, ${publication.id} as edition ${editions} ${chapter(id)}
      where ${eligible(now)} and ${membership("series", id)}
      order by ${seriesOrder} limit 1)
    order by is_first, slot, activated desc, edition desc`);
  const items = rows.rows.filter((row) => !row.is_first);
  const first = rows.rows.find((row) => row.is_first);
  return {
    items: items.slice(0, size).map(toCard),
    first: first && toCard(first),
    more: items.length > size,
  };
}

export async function seriesNeighbors(
  selectedId: string,
  articleId: string,
  now: Date,
) {
  const [series] = await db
    .select(identity)
    .from(collection)
    .where(
      and(
        eq(collection.kind, "series"),
        eq(collection.id, selectedId),
        isNull(collection.archivedAt),
      ),
    )
    .limit(1);
  if (!series) return null;
  const { rows } = await db.execute<{
    slug: string;
    title: string;
    ordinal: number;
    current: boolean;
  }>(sql`
    with ordered as (
      select ${article.id} as id, ${publication.document}->>'slug' as slug,
        ${publication.document}->>'title' as title,
        row_number() over (order by ${seriesOrder})::int as ordinal
      ${editions} ${chapter(selectedId)}
      where ${eligible(now)} and ${membership("series", selectedId)}
    )
    select slug, title, ordinal, id=${articleId}::uuid as current from ordered
    where abs(ordinal-(select ordinal from ordered where id=${articleId}::uuid))<=2
    order by ordinal limit 5`);
  const current = rows.findIndex((row) => row.current);
  return current < 0
    ? null
    : {
        name: series.name,
        description: series.description,
        slug: series.slug,
        lessons: rows,
        previous: rows[current - 1],
        next: rows[current + 1],
      };
}

export async function activeArticleTopics(
  memberships: PublishedDocument["collections"],
) {
  const ids = memberships
    .filter((item) => item.kind === "topic")
    .map((item) => item.id);
  if (!ids.length) return [];
  return db
    .select({ name: collection.name, slug: collection.slug })
    .from(collection)
    .where(
      and(
        eq(collection.kind, "topic"),
        isNull(collection.archivedAt),
        inArray(collection.id, ids),
      ),
    )
    .orderBy(asc(collection.position), asc(collection.name), asc(collection.id))
    .limit(4);
}
