import "server-only";
import { generateHTML } from "@tiptap/html/server";
import sanitizeHtml from "sanitize-html";
import { editorialExtensions } from "../../lib/editorial/extensions";
import {
  parseDocument,
  documentFacts,
  safeLink,
} from "../../lib/editorial/content";
import { adminPath } from "../../lib/identity-config";
export function renderDocument(
  input: unknown,
  surface: "admin" | "public" = "admin",
) {
  const facts = documentFacts(parseDocument(input));
  const html = generateHTML(
    facts.body,
    editorialExtensions((id) =>
      surface === "admin"
        ? adminPath(`/api/editorial/media/${id}/file`)
        : `/media/${id}/display.webp`,
    ),
  );
  const safe = sanitizeHtml(html, {
    allowedTags: [
      "p",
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
      heading: ["id"],
      h2: ["id"],
      h3: ["id"],
      h4: ["id"],
      h5: ["id"],
      h6: ["id"],
      a: ["href", "target", "rel", "data-article-id"],
      img: ["src", "alt", "loading"],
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
      a: (_tag, attrs) => ({
        tagName: "a",
        attribs: {
          ...attrs,
          href:
            surface === "admin" && attrs["data-article-id"]
              ? adminPath(`/articles/${attrs["data-article-id"]}/preview`)
              : safeLink(attrs.href ?? "")
                ? attrs.href
                : "",
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
    },
  });
  return { ...facts, html: safe };
}
