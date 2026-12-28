import { z } from "zod";
import { footballInput, emptyFootball } from "../football/contracts";
export type EditorialNode = {
  type: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: EditorialNode[];
};
export type EditorialDocument = EditorialNode & { type: "doc" };
export const emptyDocument: EditorialDocument = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
export function normalizedName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
}
export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 140)
    .replace(/-$/g, "");
}
export function safeLink(value: string) {
  if (!value || /[\u0000-\u0020\\]/.test(value) || /^\/\//.test(value))
    return false;
  if (!value.startsWith("/") && !/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value, "https://relative.invalid");
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}
const reservedHeadingIds = new Set([
  "main",
  "top",
  "article-prose",
  "article-progress",
]);
export function safeHeadingId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 180 &&
    /^[\p{L}\p{N}][\p{L}\p{N}\p{M}_.:-]*$/u.test(value) &&
    !reservedHeadingIds.has(value)
  );
}
export function safeContentLink(href: string) {
  if (!href.startsWith("#")) return safeLink(href);
  try {
    return safeHeadingId(decodeURIComponent(href.slice(1)));
  } catch {
    return false;
  }
}

export const urlField = z
  .string()
  .max(2048)
  .refine((v) => !v || safeLink(v), "Use a safe HTTP(S) or internal URL");
export const slugField = z
  .string()
  .min(1)
  .max(140)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const nodeShape: z.ZodType<EditorialNode> = z.lazy(() =>
  z
    .object({
      type: z.string().max(40),
      attrs: z.record(z.string(), z.unknown()).optional(),
      text: z.string().max(200000).optional(),
      marks: z
        .array(
          z
            .object({
              type: z.string().max(40),
              attrs: z.record(z.string(), z.unknown()).optional(),
            })
            .strict(),
        )
        .max(8)
        .optional(),
      content: z.array(nodeShape).max(1000).optional(),
    })
    .strict(),
);
const plainMarks = new Set(["bold", "italic", "underline", "strike", "code"]);
const blockTypes = new Set([
  "paragraph",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "horizontalRule",
  "codeBlock",
  "table",
  "tableRow",
  "tableCell",
  "tableHeader",
  "callout",
  "mediaImage",
]);
export function parseDocument(input: unknown): EditorialDocument {
  if (JSON.stringify(input).length > 400000)
    throw new Error("Content exceeds the document limit");
  const root = nodeShape.parse(input);
  let nodes = 0;
  function walk(node: EditorialNode, depth: number, parent: string) {
    if (++nodes > 5000 || depth > 24)
      throw new Error("Document is too complex");
    if (
      !blockTypes.has(node.type) &&
      !["doc", "text", "hardBreak"].includes(node.type)
    )
      throw new Error("Unsupported content node");
    const attrs = node.attrs ?? {};
    if (node.type === "doc" && parent) throw new Error("Nested document");
    if (node.type === "heading")
      node.attrs = z
        .object({
          level: z.number().int().min(2).max(6),
          id: z.string().max(180).nullable().optional(),
        })
        .strict()
        .parse(attrs);
    else if (node.type === "orderedList")
      node.attrs = z
        .object({
          start: z.number().int().min(1).max(1000000).default(1),
          type: z.string().max(1).nullable().optional(),
        })
        .strict()
        .parse(attrs);
    else if (["tableCell", "tableHeader"].includes(node.type))
      node.attrs = z
        .object({
          colspan: z.number().int().min(1).max(20).default(1),
          rowspan: z.number().int().min(1).max(50).default(1),
          align: z
            .enum(["left", "center", "right", "justify"])
            .nullable()
            .default(null),
          colwidth: z
            .array(z.number().int().min(20).max(2000))
            .max(20)
            .nullable()
            .default(null),
        })
        .strict()
        .parse(attrs);
    else if (node.type === "table") {
      node.attrs = z
        .object({ caption: z.string().max(500).default("") })
        .strict()
        .parse(attrs);
      if ((node.content?.length ?? 0) > 50)
        throw new Error("Table exceeds 50 rows");
    } else if (node.type === "callout")
      node.attrs = z
        .object({ kind: z.enum(["info", "note"]).default("info") })
        .strict()
        .parse(attrs);
    else if (node.type === "mediaImage")
      node.attrs = z
        .object({
          mediaId: z.uuid(),
          alt: z.string().max(500).default(""),
          caption: z.string().max(1000).default(""),
          credit: z.string().max(300).default(""),
        })
        .strict()
        .parse(attrs);
    else if (node.type === "codeBlock")
      node.attrs = z
        .object({ language: z.string().max(40).nullable().optional() })
        .strict()
        .parse(attrs);
    else if (Object.keys(attrs).length)
      throw new Error("Unsupported node attributes");
    if (node.type === "text" && (typeof node.text !== "string" || node.content))
      throw new Error("Invalid text node");
    if (node.type !== "text" && node.text !== undefined)
      throw new Error("Unexpected text property");
    if (
      ["hardBreak", "horizontalRule", "mediaImage"].includes(node.type) &&
      node.content?.length
    )
      throw new Error("Invalid leaf node");
    const inlineParent = ["paragraph", "heading"].includes(parent);
    if (
      ["text", "hardBreak"].includes(node.type) &&
      !inlineParent &&
      parent !== "codeBlock"
    )
      throw new Error("Text must belong to a text block");
    if (parent === "table" && node.type !== "tableRow")
      throw new Error("Invalid table row");
    if (
      parent === "tableRow" &&
      !["tableCell", "tableHeader"].includes(node.type)
    )
      throw new Error("Invalid table cell");
    if (
      node.type === "tableRow" &&
      (node.content?.reduce(
        (sum, child) => sum + Number(child.attrs?.colspan ?? 1),
        0,
      ) ?? 0) > 20
    )
      throw new Error("Table exceeds 20 columns");
    for (const mark of node.marks ?? []) {
      if (mark.type === "link") {
        mark.attrs = z
          .object({
            href: z.string().max(2048).refine(safeContentLink),
            articleId: z.uuid().nullable().optional(),
            target: z.enum(["_blank", "_self"]).nullable().optional(),
            rel: z.string().max(100).nullable().optional(),
            class: z.null().optional(),
          })
          .strict()
          .parse(mark.attrs);
        mark.attrs.target = "_blank";
        mark.attrs.rel = "noopener noreferrer";
      } else if (
        !plainMarks.has(mark.type) ||
        Object.keys(mark.attrs ?? {}).length
      )
        throw new Error("Unsupported text mark");
    }
    for (const child of node.content ?? []) walk(child, depth + 1, node.type);
  }
  if (root.type !== "doc" || !root.content?.length)
    throw new Error("A document needs a block");
  walk(root, 0, "");
  return root as EditorialDocument;
}
export function documentFacts(body: EditorialDocument) {
  const headings: { id: string; text: string; level: number }[] = [];
  const mediaIds = new Set<string>();
  const articleLinks = new Set<string>();
  const text: string[] = [];
  const nodeText = (n: EditorialNode): string =>
    n.text ?? (n.content ?? []).map(nodeText).join("");
  const counts = new Map<string, number>();
  const usedIds = new Set<string>();
  const storedIds = new Set<string>();
  function reserve(node: EditorialNode) {
    if (node.type === "heading" && safeHeadingId(node.attrs?.id))
      storedIds.add(node.attrs.id);
    for (const child of node.content ?? []) reserve(child);
  }
  reserve(body);
  function walk(node: EditorialNode) {
    if (node.type === "heading") {
      const value = nodeText(node).trim();
      const normalized =
        slugify(value) ||
        value
          .normalize("NFC")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 140) ||
        "section";
      const base = /^[\p{L}\p{N}]/u.test(normalized) ? normalized : "section";
      let count = counts.get(base) ?? 0;
      let id: string;
      do {
        count++;
        id = base + (count > 1 ? `-${count}` : "");
      } while (!safeHeadingId(id) || usedIds.has(id) || storedIds.has(id));
      const stored = node.attrs?.id;
      if (safeHeadingId(stored) && !usedIds.has(stored)) id = stored;
      else counts.set(base, count);
      usedIds.add(id);
      node.attrs = { ...node.attrs, id };
      headings.push({ id, text: value, level: Number(node.attrs.level) });
    }
    if (["paragraph", "heading", "codeBlock"].includes(node.type))
      text.push(nodeText(node));
    if (node.type === "mediaImage") mediaIds.add(String(node.attrs?.mediaId));
    for (const mark of node.marks ?? [])
      if (mark.type === "link" && mark.attrs?.articleId)
        articleLinks.add(String(mark.attrs.articleId));
    for (const child of node.content ?? []) walk(child);
  }
  walk(body);
  const plainText = text.join("\n");
  const wordCount = plainText.trim()
    ? plainText.trim().split(/\s+/u).length
    : 0;
  return {
    body,
    plainText,
    wordCount,
    readingMinutes: Math.max(1, Math.ceil(wordCount / 220)),
    headings,
    mediaIds: [...mediaIds],
    articleLinks: [...articleLinks],
  };
}
const uniqueIds = z
  .array(z.uuid())
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length);
const articleFields = z
  .object({
    title: z.string().trim().min(1).max(240),
    subtitle: z.string().max(300).default(""),
    excerpt: z.string().max(1000).default(""),
    slug: slugField,
    contentType: z.string().trim().min(1).max(40).default("article"),
    categoryId: z.uuid(),
    schemaVersion: z.literal(1).default(1),
    body: z.unknown().transform(parseDocument),
    tagIds: uniqueIds.default([]),
    topicIds: uniqueIds.default([]),
    series: z
      .array(
        z
          .object({ id: z.uuid(), position: z.number().int().min(1).max(500) })
          .strict(),
      )
      .max(20)
      .default([]),
    authors: z
      .array(
        z
          .object({
            id: z.uuid(),
            contribution: z.string().trim().min(1).max(40).default("Author"),
          })
          .strict(),
      )
      .max(20)
      .default([]),
    sources: z
      .array(
        z
          .object({
            label: z.string().trim().min(1).max(200),
            url: z
              .string()
              .max(2048)
              .refine((v) => /^https?:\/\//i.test(v) && safeLink(v)),
            accessedOn: z.union([z.iso.date(), z.literal("")]).default(""),
          })
          .strict(),
      )
      .max(50)
      .default([]),
    featuredImageId: z.uuid().nullable().default(null),
    featuredAlt: z.string().max(500).default(""),
    socialImageId: z.uuid().nullable().default(null),
    seoTitle: z.string().max(240).default(""),
    seoDescription: z.string().max(1000).default(""),
    socialTitle: z.string().max(240).default(""),
    socialDescription: z.string().max(1000).default(""),
    canonicalOverride: urlField.default(""),
    canonicalReason: z.string().max(500).default(""),
    intendedIndexing: z.boolean().default(true),
    football: footballInput.default(emptyFootball),
  })
  .strict();
export const articleInput = articleFields.superRefine((value, ctx) => {
  if (value.canonicalOverride && value.canonicalReason.trim().length < 20)
    ctx.addIssue({
      code: "custom",
      message: "Explain the canonical override (20 characters minimum)",
      path: ["canonicalReason"],
    });
  if (
    new Set(value.authors.map((a) => a.id)).size !== value.authors.length ||
    new Set(value.series.map((s) => s.id)).size !== value.series.length
  )
    ctx.addIssue({
      code: "custom",
      message: "Duplicate attribution or membership",
    });
});
export type ArticleInput = z.infer<typeof articleInput>;
export const collectionKinds = ["category", "tag", "topic", "series"] as const;
export type CollectionKind = (typeof collectionKinds)[number];
export const collectionInput = z
  .object({
    kind: z.enum(collectionKinds),
    name: z.string().trim().min(2).max(120),
    slug: slugField,
    description: z.string().max(3000).default(""),
    introduction: z.string().max(10000).default(""),
    seoTitle: z.string().max(240).default(""),
    seoDescription: z.string().max(1000).default(""),
    parentId: z.uuid().nullable().default(null),
    featuredImageId: z.uuid().nullable().default(null),
    position: z.number().int().min(0).max(10000).default(0),
    discoverable: z.boolean().default(false),
  })
  .strict();
export const authorInput = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: slugField,
    biography: z.string().max(10000).default(""),
    expertise: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
    credentials: z.array(z.string().trim().min(1).max(240)).max(20).default([]),
    links: z
      .array(
        z
          .object({
            label: z.string().min(1).max(80),
            url: z
              .string()
              .max(2048)
              .refine((v) => /^https?:\/\//i.test(v) && safeLink(v)),
          })
          .strict(),
      )
      .max(10)
      .default([]),
    imageId: z.uuid().nullable().default(null),
    staffUserId: z.uuid().nullable().default(null),
  })
  .strict();

export const recoverableDraftInput = articleFields.extend({
  title: z.string().max(240),
  slug: z.string().max(140),
  categoryId: z.union([z.uuid(), z.literal("")]),
  canonicalOverride: z.string().max(2048),
  sources: z
    .array(
      z
        .object({
          label: z.string().max(200),
          url: z.string().max(2048),
          accessedOn: z.string().max(10),
        })
        .strict(),
    )
    .max(50),
});
