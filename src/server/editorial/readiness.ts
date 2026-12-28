import "server-only";
import { and, eq, inArray, isNull, lte } from "drizzle-orm";
import { validateAssociations, freezeFootball } from "../football/associations";
import { editorialDb as db, type EditorialDb } from "./db";
import {
  article,
  articleRevision,
  collection,
  author,
  mediaAsset,
} from "./schema";
import {
  workflow,
  publication,
  type PublishedDocument,
} from "./workflow-schema";
import {
  articleInput,
  documentFacts,
  type EditorialNode,
} from "../../lib/editorial/content";
import { renderDocument } from "./render";
import { getSiteConfig } from "../../lib/site-config";
import { verifyMediaObjects } from "./storage";
export type Readiness = {
  blockers: string[];
  recommendations: string[];
  document: PublishedDocument | null;
  mediaIds: string[];
};
export async function revisionReadiness(
  articleId: string,
  revisionId: string,
  correction = "",
  database: EditorialDb = db,
  snapshotOverride?: import("../../lib/editorial/content").ArticleInput,
): Promise<Readiness> {
  const blockers: string[] = [];
  const recommendations: string[] = [];
  const [revision] = snapshotOverride
    ? [{ snapshot: snapshotOverride }]
    : await database
        .select()
        .from(articleRevision)
        .where(
          and(
            eq(articleRevision.id, revisionId),
            eq(articleRevision.articleId, articleId),
          ),
        );
  if (!revision)
    return {
      blockers: ["Revision unavailable"],
      recommendations,
      document: null,
      mediaIds: [],
    };
  let snapshot;
  try {
    snapshot = articleInput.parse(revision.snapshot);
    renderDocument(snapshot.body, "public");
  } catch {
    return {
      blockers: ["Content or metadata cannot be rendered safely"],
      recommendations,
      document: null,
      mediaIds: [],
    };
  }
  const facts = documentFacts(snapshot.body);
  blockers.push(
    ...(await validateAssociations(
      database,
      snapshot.football,
      undefined,
      true,
    )),
  );
  if (!facts.plainText.trim() && !facts.mediaIds.length)
    blockers.push("Add meaningful article body content");
  const ids = [
    snapshot.categoryId,
    ...snapshot.tagIds,
    ...snapshot.topicIds,
    ...snapshot.series.map((s) => s.id),
  ];
  const collections = await database
    .select()
    .from(collection)
    .where(inArray(collection.id, ids));
  const category = collections.find(
    (c) => c.id === snapshot.categoryId && c.kind === "category",
  );
  if (!category || category.archivedAt)
    blockers.push("Choose an active primary category");
  for (const [kind, selected] of [
    ["tag", snapshot.tagIds],
    ["topic", snapshot.topicIds],
    ["series", snapshot.series.map((s) => s.id)],
  ] as const)
    for (const id of selected)
      if (
        !collections.some(
          (c) => c.id === id && c.kind === kind && !c.archivedAt,
        )
      )
        blockers.push("An article collection is unavailable or archived");
  const authors = snapshot.authors.length
    ? await database
        .select()
        .from(author)
        .where(
          inArray(
            author.id,
            snapshot.authors.map((a) => a.id),
          ),
        )
    : [];
  if (!authors.length)
    blockers.push("Add at least one active author attribution");
  for (const byline of snapshot.authors)
    if (!authors.some((a) => a.id === byline.id && !a.archivedAt))
      blockers.push("An attributed author is unavailable or archived");
  const mediaIds = [
    ...new Set(
      [
        ...facts.mediaIds,
        snapshot.featuredImageId,
        snapshot.socialImageId,
        ...authors.map((a) => a.imageId),
        ...collections.map((c) => c.featuredImageId),
      ].filter((v): v is string => Boolean(v)),
    ),
  ];
  if (mediaIds.length > 50)
    blockers.push("Publication supports at most 50 distinct images");
  const images = mediaIds.length
    ? await database
        .select()
        .from(mediaAsset)
        .where(inArray(mediaAsset.id, mediaIds))
    : [];
  for (const id of mediaIds) {
    const image = images.find((i) => i.id === id);
    if (!image || image.state !== "ready" || image.archivedAt) {
      blockers.push("A required image is unavailable or archived");
      continue;
    }
    if (!image.credit.trim() || !image.license.trim() || !image.rights.trim())
      blockers.push(
        "Record image credit, license and usage rights before publication",
      );
  }
  const walk = (node: EditorialNode) => {
    if (node.type === "mediaImage" && !String(node.attrs?.alt ?? "").trim())
      blockers.push("Inline images need article-specific alternative text");
    for (const mark of node.marks ?? [])
      if (mark.type === "link") {
        const href = String(mark.attrs?.href ?? "");
        if (
          /^\/(admin|api)(\/|$)/.test(href) ||
          (href.startsWith(
            new URL(
              process.env.ADMIN_ORIGIN ?? getSiteConfig(process.env).origin,
            ).origin,
          ) &&
            new URL(
              process.env.ADMIN_ORIGIN ?? getSiteConfig(process.env).origin,
            ).origin !== getSiteConfig(process.env).origin)
        )
          blockers.push(
            "Remove private administrative links from public content",
          );
      }
    for (const child of node.content ?? []) walk(child);
  };
  walk(snapshot.body);
  if (
    snapshot.featuredImageId &&
    !snapshot.featuredAlt.trim() &&
    !images.find((i) => i.id === snapshot.featuredImageId)?.alt.trim()
  )
    blockers.push("Add featured image alternative text");
  for (const linkedId of facts.articleLinks) {
    if (linkedId === articleId) continue;
    const [target] = await database
      .select({ document: publication.document })
      .from(workflow)
      .innerJoin(article, eq(article.id, workflow.articleId))
      .innerJoin(publication, eq(publication.id, workflow.publishedId))
      .where(
        and(
          eq(workflow.articleId, linkedId),
          eq(article.id, linkedId),
          isNull(article.archivedAt),
          isNull(article.deletedAt),
          lte(publication.publishedAt, new Date()),
        ),
      );
    if (!target)
      blockers.push("An internal article link is not currently published");
    else {
      const replace = (node: EditorialNode) => {
        for (const mark of node.marks ?? [])
          if (mark.attrs?.articleId === linkedId)
            mark.attrs = {
              href: "/articles/" + target.document.slug,
              target: "_blank",
              rel: "noopener noreferrer",
            };
        for (const child of node.content ?? []) replace(child);
      };
      replace(snapshot.body);
    }
  }
  const removeInternalIds = (node: EditorialNode) => {
    for (const mark of node.marks ?? [])
      if (mark.attrs?.articleId === articleId)
        mark.attrs = {
          href: "/articles/" + snapshot.slug,
          target: "_blank",
          rel: "noopener noreferrer",
        };
    for (const child of node.content ?? []) removeInternalIds(child);
  };
  removeInternalIds(snapshot.body);
  if (!snapshot.featuredImageId)
    recommendations.push("Consider a useful, licensed featured image");
  if (!snapshot.seoTitle.trim())
    recommendations.push("Consider a distinct meta title");
  if (!snapshot.seoDescription.trim())
    recommendations.push("Add a useful meta description");
  if (!snapshot.excerpt.trim())
    recommendations.push("Add an excerpt for discovery");
  if (
    facts.headings.some((h, i) =>
      i === 0 ? h.level !== 2 : h.level > facts.headings[i - 1].level + 1,
    )
  )
    recommendations.push("Review heading hierarchy");
  if (!snapshot.sources.length)
    recommendations.push("Add supporting sources where appropriate");
  if (blockers.length || !category)
    return {
      blockers: [...new Set(blockers)],
      recommendations,
      document: null,
      mediaIds,
    };
  const document: PublishedDocument = {
    football: await freezeFootball(database, snapshot.football),
    id: articleId,
    title: snapshot.title,
    subtitle: snapshot.subtitle,
    excerpt: snapshot.excerpt,
    slug: snapshot.slug,
    body: snapshot.body,
    contentType: snapshot.contentType,
    category: { id: category.id, name: category.name, slug: category.slug },
    collections: collections
      .filter((c) => c.id !== category.id)
      .map((c) => ({
        id: c.id,
        kind: c.kind,
        name: c.name,
        slug: c.slug,
        description: c.description,
        introduction: c.introduction,
        position: snapshot.series.find((s) => s.id === c.id)?.position ?? null,
      })),
    authors: snapshot.authors.map((byline) => {
      const person = authors.find((a) => a.id === byline.id)!;
      return {
        id: person.id,
        name: person.name,
        slug: person.slug,
        biography: person.biography,
        expertise: person.expertise,
        credentials: person.credentials,
        links: person.links,
        imageId: person.imageId,
        contribution: byline.contribution,
      };
    }),
    media: images.map((i) => ({
      id: i.id,
      width: i.width,
      height: i.height,
      alt: i.alt,
      caption: i.caption,
      credit: i.credit,
      license: i.license,
      sourceUrl: i.sourceUrl,
    })),
    featuredImageId: snapshot.featuredImageId,
    featuredAlt: snapshot.featuredAlt,
    socialImageId: snapshot.socialImageId,
    sources: snapshot.sources,
    seo: {
      title: snapshot.seoTitle,
      description: snapshot.seoDescription,
      socialTitle: snapshot.socialTitle,
      socialDescription: snapshot.socialDescription,
      canonicalOverride: snapshot.canonicalOverride,
      index: snapshot.intendedIndexing,
    },
    correction,
    wordCount: facts.wordCount,
    readingMinutes: facts.readingMinutes,
    headings: facts.headings,
  };
  return { blockers: [], recommendations, document, mediaIds };
}
export async function readinessWithStorage(
  articleId: string,
  revisionId: string,
  correction = "",
) {
  const result = await revisionReadiness(articleId, revisionId, correction);
  if (!result.blockers.length)
    try {
      await verifyMediaObjects(result.mediaIds);
    } catch {
      result.blockers.push(
        "Required image objects could not be verified in private storage",
      );
      result.document = null;
    }
  return result;
}
