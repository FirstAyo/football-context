import { Extension, Node, mergeAttributes } from "@tiptap/core";
import type { DOMOutputSpec } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import {
  Table,
  TableRow,
  TableCell,
  TableHeader,
} from "@tiptap/extension-table";
import { safeContentLink } from "./content";
export function editorialExtensions(
  mediaUrl: (id: string) => string,
  reading = false,
) {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4, 5, 6] },
      link: {
        openOnClick: false,
        autolink: false,
        isAllowedUri: (value) => safeContentLink(value),
      },
    }),
    Extension.create({
      name: "editorialAttributes",
      addGlobalAttributes() {
        return [
          { types: ["heading"], attributes: { id: { default: null } } },
          {
            types: ["link"],
            attributes: {
              articleId: {
                default: null,
                parseHTML: (element) => element.getAttribute("data-article-id"),
                renderHTML: (attrs) =>
                  attrs.articleId ? { "data-article-id": attrs.articleId } : {},
              },
            },
          },
        ];
      },
    }),
    Table.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          caption: {
            default: "",
            parseHTML: (element) =>
              element.querySelector("caption")?.textContent ?? "",
          },
        };
      },
      renderHTML({ HTMLAttributes }) {
        const { caption, ...attrs } = HTMLAttributes;
        const table: DOMOutputSpec = [
          "table",
          attrs,
          ...(caption ? [["caption", String(caption)]] : []),
          ["tbody", 0],
        ];
        return reading
          ? [
              "div",
              {
                "data-table-scroll": "",
                role: "region",
                tabindex: "0",
                "aria-label": caption ? String(caption) : "Article table",
              },
              table,
            ]
          : table;
      },
    }).configure({ resizable: false, View: null }),
    TableRow,
    TableCell,
    TableHeader,
    Node.create({
      name: "callout",
      group: "block",
      content: "block+",
      defining: true,
      addAttributes() {
        return { kind: { default: "info" } };
      },
      parseHTML() {
        return [{ tag: "aside[data-callout]" }];
      },
      renderHTML({ HTMLAttributes }) {
        return [
          "aside",
          mergeAttributes(
            { "data-callout": "true", role: "note" },
            HTMLAttributes,
          ),
          0,
        ];
      },
    }),
    Node.create({
      name: "mediaImage",
      group: "block",
      atom: true,
      draggable: true,
      addAttributes() {
        return {
          mediaId: { default: null },
          alt: { default: "" },
          caption: { default: "" },
          credit: { default: "" },
        };
      },
      parseHTML() {
        return [
          {
            tag: "figure[data-media-id]",
            getAttrs: (element) => ({
              mediaId: element.getAttribute("data-media-id"),
              alt: element.querySelector("img")?.alt ?? "",
              caption: element.querySelector("figcaption")?.textContent ?? "",
              credit: element.getAttribute("data-credit") ?? "",
            }),
          },
        ];
      },
      renderHTML({ node }) {
        return [
          "figure",
          {
            "data-media-id": node.attrs.mediaId,
            "data-credit": node.attrs.credit,
          },
          [
            "img",
            {
              src: mediaUrl(node.attrs.mediaId),
              alt: node.attrs.alt,
              loading: "lazy",
            },
          ],
          ...(node.attrs.caption || node.attrs.credit
            ? [
                [
                  "figcaption",
                  [node.attrs.caption, node.attrs.credit]
                    .filter(Boolean)
                    .join(" · "),
                ],
              ]
            : []),
        ];
      },
    }),
  ];
}
