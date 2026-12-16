import "server-only";
import { and, eq, isNull, lte, desc, sql } from "drizzle-orm";
import { editorialDb as db } from "./db";
import { workflow, publication, deliveryEvent } from "./workflow-schema";
import { article } from "./schema";
import { getSiteConfig } from "../../lib/site-config";
import { z } from "zod";
// Internal server read contract. No anonymous HTTP adapter is added in Phase 05.
export async function publishedContent(
  input: { id?: string; slug?: string; page?: number; category?: string } = {},
  now = new Date(),
) {
  const query = z
    .object({
      id: z.uuid().optional(),
      slug: z.string().max(140).optional(),
      page: z.number().int().min(1).max(1000).default(1),
      category: z.uuid().optional(),
    })
    .strict()
    .parse(input);
  const rows = await db
    .select({
      id: publication.id,
      document: publication.document,
      publishedAt: publication.firstPublishedAt,
      modifiedAt: publication.modifiedAt,
    })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(
      and(
        isNull(article.archivedAt),
        isNull(article.deletedAt),
        lte(publication.publishedAt, now),
        query.id ? eq(article.id, query.id) : undefined,
        query.slug
          ? sql`${publication.document}->>'slug'=${query.slug}`
          : undefined,
        query.category
          ? sql`${publication.document}->'category'->>'id'=${query.category}`
          : undefined,
      ),
    )
    .orderBy(desc(publication.publishedAt), desc(publication.id))
    .limit(20)
    .offset((query.page - 1) * 20);
  return rows.map((row) => ({
    ...row.document,
    url: getSiteConfig(process.env).origin + "/articles/" + row.document.slug,
    publishedAt: row.publishedAt.toISOString(),
    modifiedAt: row.modifiedAt.toISOString(),
    media: row.document.media.map((image) => ({
      ...image,
      url:
        getSiteConfig(process.env).origin + `/media/${image.id}/display.webp`,
    })),
  }));
}
export async function publishedRedirect(slug: string) {
  z.string().max(140).parse(slug);
  const [reservation] = await db
    .select({ articleId: publication.articleId })
    .from(publication)
    .where(sql`${publication.document}->>'slug'=${slug}`)
    .limit(1);
  if (!reservation) return null;
  const [eligible] = await publishedContent({ id: reservation.articleId });
  return eligible && eligible.slug !== slug
    ? { status: 301 as const, url: eligible.url }
    : null;
}
export async function publishedMediaEligibility(id: string) {
  z.uuid().parse(id);
  const [eligible] = await db
    .select({ id: article.id })
    .from(workflow)
    .innerJoin(article, eq(article.id, workflow.articleId))
    .innerJoin(publication, eq(publication.id, workflow.publishedId))
    .where(
      and(
        isNull(article.archivedAt),
        isNull(article.deletedAt),
        lte(publication.publishedAt, new Date()),
        sql`${publication.document}->'media' @> ${JSON.stringify([{ id }])}::jsonb`,
      ),
    )
    .limit(1);
  return Boolean(eligible);
}
export async function deliveryChanges(
  after: { at: string; id: string } | null = null,
  limit = 50,
) {
  if (after)
    z.object({ at: z.iso.datetime(), id: z.uuid() }).strict().parse(after);
  z.number().int().min(1).max(100).parse(limit);
  return db
    .select({
      id: deliveryEvent.id,
      articleId: deliveryEvent.articleId,
      kind: deliveryEvent.kind,
      slug: deliveryEvent.slug,
      previousSlug: deliveryEvent.previousSlug,
      // Preserve database microseconds so pagination cannot skip events within a millisecond.
      createdAt: sql<string>`to_char(${deliveryEvent.createdAt} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(deliveryEvent)
    .where(
      after
        ? sql`(${deliveryEvent.createdAt},${deliveryEvent.id})>(${after.at}::timestamptz,${after.id}::uuid)`
        : undefined,
    )
    .orderBy(deliveryEvent.createdAt, deliveryEvent.id)
    .limit(limit);
}
