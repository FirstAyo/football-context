import "server-only";
import { generateHTML } from "@tiptap/html/server";
import sanitizeHtml from "sanitize-html";
import { editorialExtensions } from "../../lib/editorial/extensions";
import {
  parseDocument,
  documentFacts,
  safeContentLink,
  type EditorialDocument,
  type EditorialNode,
} from "../../lib/editorial/content";
import type { PublishedDocument } from "./workflow-schema";
import { adminPath } from "../../lib/identity-config";
import { responsiveSources, type Rendition } from "@/lib/image-variants";
type RenderMedia = (PublishedDocument["media"][number] & { variants?: Rendition[] })[];
export function renderDocument(
  input: unknown,
  surface: "admin" | "public" = "admin",
  articleMedia?: RenderMedia,
) {
  const document = parseDocument(input);
  const byId = new Map(articleMedia?.map((image) => [image.id, image]));
  if (articleMedia) {
    function eligibleChildren(node: EditorialNode) {
      node.content = node.content?.filter((child) => {
        if (child.type === "mediaImage") {
          const asset = byId.get(String(child.attrs?.mediaId));
          if (!asset) return false;
          child.attrs = {
            ...child.attrs,
            alt: child.attrs?.alt || asset.alt,
            caption: child.attrs?.caption || asset.caption,
            credit: [
              ...new Set([child.attrs?.credit, asset.credit].filter(Boolean)),
            ].join(" · "),
          };
        }
        eligibleChildren(child);
        return true;
      });
    }
    eligibleChildren(document);
    // Leave the approved source untouched. Older missing media may leave an empty document.
    if (!document.content?.length) document.content = [{ type: "paragraph" }];
  }
  const facts = documentFacts(document);
  const html = generateHTML(
    facts.body,
    editorialExtensions(
      (id) =>
        surface === "admin"
          ? adminPath(`/api/editorial/media/${id}/file`)
          : `/media/${id}/display.webp`,
      Boolean(articleMedia),
    ),
  );
  const headingAttributes = ["id", "tabindex"];
  const headingAnchor = (tagName: string, attribs: Record<string, string>) => ({
    tagName,
    attribs: surface === "public" && attribs.id ? { ...attribs, tabindex: "-1" } : attribs,
  });
  const safe = sanitizeHtml(html, {
    allowedTags: [
      "p",
      "div",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "strong",
      "em",
      "u",
      "s",
      "ul",
      "ol",
      "li",
      "blockquote",
      "hr",
      "br",
      "pre",
      "code",
      "a",
      "table",
      "caption",
      "tbody",
      "thead",
      "tr",
      "th",
      "td",
      "figure",
      "img",
      "figcaption",
      "aside",
    ],
    allowedAttributes: {
      h2: headingAttributes,
      h3: headingAttributes,
      h4: headingAttributes,
      h5: headingAttributes,
      h6: headingAttributes,
      a: ["href", "target", "rel", "data-article-id"],
      img: ["src", "srcset", "sizes", "alt", "loading", "width", "height"],
      div: ["data-table-scroll", "role", "tabindex", "aria-label"],
      figure: ["data-media-id", "data-credit"],
      aside: ["data-callout", "role", "kind"],
      th: ["colspan", "rowspan", "style"],
      td: ["colspan", "rowspan", "style"],
      ol: ["start", "type"],
    },
    allowedSchemes: ["http", "https"],
    allowedStyles: {
      th: { "text-align": [/^(left|center|right|justify)$/] },
      td: { "text-align": [/^(left|center|right|justify)$/] },
    },
    allowProtocolRelative: false,
    transformTags: {
      h2: headingAnchor,
      h3: headingAnchor,
      h4: headingAnchor,
      h5: headingAnchor,
      h6: headingAnchor,
      img: (_tag, attrs) => {
        const id = /^\/media\/([0-9a-f-]+)\/display\.webp$/i.exec(
          attrs.src ?? "",
        )?.[1];
        const asset = id && byId.get(id);
        const srcset = asset && responsiveSources(asset.id, asset.variants).webp;
        return {
          tagName: "img",
          attribs: asset
            ? {
                ...attrs,
                width: String(asset.width),
                height: String(asset.height),
                ...(srcset && { srcset, sizes: "(max-width: 824px) calc(100vw - 32px), 760px" }),
              }
            : attrs,
        };
      },
      a: (_tag, attrs) => ({
        tagName: "a",
        attribs: {
          ...attrs,
          href:
            surface === "admin" && attrs["data-article-id"]
              ? adminPath(`/articles/${attrs["data-article-id"]}/preview`)
              : safeContentLink(attrs.href ?? "")
                ? attrs.href
                : "",
          rel: "noopener noreferrer",
          target: surface === "admin" ? "_blank" : "_self",
        },
      }),
    },
  });
  return { ...facts, html: safe };
}

export function renderPublishedDocument(
  input: EditorialDocument,
  media: RenderMedia,
) {
  try {
    return renderDocument(input, "public", media);
  } catch {
    // Preserve readable legacy text without copying attributes, links or embeds.
    let remaining = 5000;
    const blocks: EditorialNode[] = [];
    const discard = new Set([
      "script",
      "style",
      "iframe",
      "embed",
      "object",
      "mediaImage",
    ]);
    function collect(node: EditorialNode, depth: number, words: string[]) {
      if (--remaining < 0 || depth > 24 || discard.has(node.type)) return;
      if (node.type === "text" && typeof node.text === "string") {
        words.push(node.text.slice(0, 200000));
      }
      for (const child of node.content ?? []) collect(child, depth + 1, words);
    }
    let characterBudget = 200000;
    for (const block of input.content ?? []) {
      if (remaining <= 0 || characterBudget <= 0) break;
      const words: string[] = [];
      collect(block, 0, words);
      const value = words.join("").slice(0, characterBudget);
      characterBudget -= value.length;
      if (value.trim())
        blocks.push({
          type: "paragraph",
          content: [{ type: "text", text: value }],
        });
    }
    return renderDocument(
      {
        type: "doc",
        content: blocks.length ? blocks : [{ type: "paragraph" }],
      },
      "public",
      media,
    );
  }
}
