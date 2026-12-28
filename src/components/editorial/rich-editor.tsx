"use client";
import { useEffect, useMemo, useState } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import { Markdown, MarkdownManager } from "@tiptap/markdown";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Minus,
  Link2,
  ImagePlus,
  Table2,
  Undo2,
  Redo2,
  Info,
  Search,
  Download,
  Upload,
} from "lucide-react";
import { editorialExtensions } from "@/lib/editorial/extensions";
import {
  parseDocument,
  documentFacts,
  safeLink,
  type EditorialDocument,
  type EditorialNode,
} from "@/lib/editorial/content";
import { Dialog, Field } from "../admin/primitives";
import { MediaPicker } from "./media-picker";
type Props = {
  body: EditorialDocument;
  prefix: string;
  readOnly: boolean;
  onChange: (body: EditorialDocument) => void;
  onReady: (editor: Editor) => void;
  onValidityChange: (valid: boolean) => void;
};
export default function RichEditor({
  body,
  prefix,
  readOnly,
  onChange,
  onReady,
  onValidityChange,
}: Props) {
  const extensions = useMemo(
    () => [
      ...editorialExtensions(
        (id) => prefix + `/api/editorial/media/${id}/file`,
      ),
      Markdown,
    ],
    [prefix],
  );
  const [dialog, setDialog] = useState<
    "link" | "table" | "find" | "markdown" | "export" | null
  >(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [picker, setPicker] = useState(false);
  const [image, setImage] = useState<{
    mediaId: string;
    alt: string;
    caption: string;
    credit: string;
    edit?: boolean;
  } | null>(null);
  const [href, setHref] = useState("");
  const [internalId, setInternalId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    { id: string; title: string; slug: string }[]
  >([]);
  const [markdown, setMarkdown] = useState("");
  const [imported, setImported] = useState<EditorialDocument | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const manager = useMemo(
    () =>
      new MarkdownManager({
        extensions: editorialExtensions((id) => `media:${id}`),
      }),
    [],
  );
  const editor = useEditor({
    extensions,
    content: body,
    immediatelyRender: false,
    editable: !readOnly,
    onCreate: ({ editor }) => onReady(editor),
    onUpdate: ({ editor }) => {
      try {
        onChange(parseDocument(editor.getJSON()));
        onValidityChange(true);
        setError("");
      } catch {
        onValidityChange(false);
        setError(
          "This formatting exceeds the supported document limits. Undo the last change before saving.",
        );
      }
    },
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "Article body",
        "aria-multiline": "true",
        class: "article-writing-content",
      },
      handlePaste: (_view, event) => {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        const html = event.clipboardData?.getData("text/html");
        if (!html && /(^#{1,6}\s|^[-*]\s|^\d+\.\s|^\|.+\|)/m.test(text)) {
          event.preventDefault();
          setMarkdown(text);
          setImported(null);
          setPasteMode(true);
          setDialog("markdown");
          return true;
        }
        if (html)
          setNotice(
            "Pasted HTML is limited to supported formatting. Embeds and external images are omitted; use the private media library.",
          );
        return false;
      },
    },
  });
  useEditorState({
    editor,
    selector: ({ editor }) => ({
      from: editor?.state.selection.from,
      to: editor?.state.selection.to,
      bold: editor?.isActive("bold"),
      italic: editor?.isActive("italic"),
      underline: editor?.isActive("underline"),
      strike: editor?.isActive("strike"),
      heading: editor?.getAttributes("heading").level,
      table: editor?.isActive("table"),
      image: editor?.isActive("mediaImage"),
      bullet: editor?.isActive("bulletList"),
      ordered: editor?.isActive("orderedList"),
      quote: editor?.isActive("blockquote"),
      link: editor?.isActive("link"),
    }),
  });
  useEffect(() => {
    if (editor && JSON.stringify(body) !== JSON.stringify(editor.getJSON()))
      editor.commands.setContent(body, { emitUpdate: false });
  }, [body, editor]);
  if (!editor)
    return (
      <p className="editor-loading" role="status">
        Loading the writing tools…
      </p>
    );
  const button = (
    label: string,
    icon: React.ReactNode,
    action: () => void,
    active = false,
    disabled = false,
  ) => (
    <button
      type="button"
      className="format-button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={readOnly || disabled}
      onClick={action}
    >
      {icon}
    </button>
  );
  function exportMarkdown() {
    if (!editor) return;
    let clone: EditorialDocument;
    try {
      clone = parseDocument(editor.getJSON());
    } catch {
      setError("Correct unsupported formatting before exporting Markdown.");
      return;
    }
    function simplify(node: EditorialNode): EditorialNode {
      if (node.type === "mediaImage")
        return {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: `[Private image ${node.attrs?.mediaId}: ${[node.attrs?.alt, node.attrs?.caption, node.attrs?.credit].filter(Boolean).join(" · ")}]`,
            },
          ],
        };
      if (node.type === "callout")
        return {
          type: "blockquote",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: String(node.attrs?.kind ?? "note").toUpperCase(),
                },
              ],
            },
            ...(node.content ?? []).map(simplify),
          ],
        };
      return { ...node, content: node.content?.map(simplify) };
    }
    setMarkdown(manager.serialize(simplify(clone)));
    setDialog("export");
  }
  async function searchLinks() {
    try {
      const response = await fetch(
        prefix + "/api/editorial/articles?q=" + encodeURIComponent(query),
      );
      if (!response.ok) throw new Error();
      setResults((await response.json()).rows);
    } catch {
      setError(
        "Draft link search is unavailable. Your own draft permissions still apply.",
      );
    }
  }
  function replaceText() {
    if (!editor || !find) return;
    const matches: { from: number; to: number }[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text) {
        let offset = 0;
        for (;;) {
          const next = node.text.indexOf(find, offset);
          if (next < 0 || matches.length >= 200) break;
          matches.push({ from: pos + next, to: pos + next + find.length });
          offset = next + find.length;
        }
      }
    });
    const tr = editor.state.tr;
    for (const match of matches.reverse())
      tr.insertText(replace, match.from, match.to);
    editor.view.dispatch(tr);
    setNotice(
      `Replaced ${matches.length} matching text segments (up to 200 per operation).`,
    );
    setDialog(null);
  }
  return (
    <div className="rich-editor">
      <div
        className="format-toolbar"
        role="toolbar"
        aria-label="Article formatting"
      >
        <label className="heading-select">
          <span className="sr-only">Body style</span>
          <select
            aria-label="Body style"
            disabled={readOnly}
            value={
              editor.isActive("heading")
                ? String(editor.getAttributes("heading").level)
                : "paragraph"
            }
            onChange={(event) =>
              event.target.value === "paragraph"
                ? editor.chain().focus().setParagraph().run()
                : editor
                    .chain()
                    .focus()
                    .toggleHeading({
                      level: Number(event.target.value) as 2 | 3 | 4 | 5 | 6,
                    })
                    .run()
            }
          >
            <option value="paragraph">Paragraph</option>
            {[2, 3, 4, 5, 6].map((level) => (
              <option key={level} value={level}>
                Heading {level}
              </option>
            ))}
          </select>
        </label>
        {button(
          "Bold",
          <Bold size={16} />,
          () => editor.chain().focus().toggleBold().run(),
          editor.isActive("bold"),
        )}
        {button(
          "Italic",
          <Italic size={16} />,
          () => editor.chain().focus().toggleItalic().run(),
          editor.isActive("italic"),
        )}
        {button(
          "Underline",
          <Underline size={16} />,
          () => editor.chain().focus().toggleUnderline().run(),
          editor.isActive("underline"),
        )}
        {button(
          "Strikethrough",
          <Strikethrough size={16} />,
          () => editor.chain().focus().toggleStrike().run(),
          editor.isActive("strike"),
        )}
        <span className="toolbar-divider" />
        {button(
          "Bullet list",
          <List size={16} />,
          () => editor.chain().focus().toggleBulletList().run(),
          editor.isActive("bulletList"),
        )}
        {button(
          "Ordered list",
          <ListOrdered size={16} />,
          () => editor.chain().focus().toggleOrderedList().run(),
          editor.isActive("orderedList"),
        )}
        {button(
          "Blockquote",
          <Quote size={16} />,
          () => editor.chain().focus().toggleBlockquote().run(),
          editor.isActive("blockquote"),
        )}
        {button("Horizontal divider", <Minus size={16} />, () =>
          editor.chain().focus().setHorizontalRule().run(),
        )}
        {button(
          "Internal or external link",
          <Link2 size={16} />,
          () => {
            setHref(editor.getAttributes("link").href ?? "");
            setInternalId(null);
            setDialog("link");
          },
          editor.isActive("link"),
        )}
        {button("Insert inline image", <ImagePlus size={16} />, () =>
          setPicker(true),
        )}
        {button(
          "Insert or manage table",
          <Table2 size={16} />,
          () => setDialog("table"),
          editor.isActive("table"),
        )}
        {button("Information callout", <Info size={16} />, () =>
          editor.chain().focus().toggleWrap("callout", { kind: "info" }).run(),
        )}
        <button
          type="button"
          className="format-text"
          disabled={readOnly}
          onClick={() =>
            editor.chain().focus().toggleWrap("callout", { kind: "note" }).run()
          }
        >
          Note
        </button>
        {button(
          "Undo",
          <Undo2 size={16} />,
          () => editor.chain().focus().undo().run(),
          false,
          !editor.can().undo(),
        )}
        {button(
          "Redo",
          <Redo2 size={16} />,
          () => editor.chain().focus().redo().run(),
          false,
          !editor.can().redo(),
        )}
        {button("Find and replace", <Search size={16} />, () =>
          setDialog("find"),
        )}
        {button("Import or paste Markdown", <Upload size={16} />, () => {
          setMarkdown("");
          setImported(null);
          setPasteMode(false);
          setDialog("markdown");
        })}
        <button
          type="button"
          className="format-button"
          aria-label="Export Markdown"
          title="Export Markdown"
          onClick={exportMarkdown}
        >
          <Download size={16} />
        </button>
      </div>
      {editor.isActive("mediaImage") && !readOnly && (
        <button
          className="a-text-button"
          type="button"
          onClick={() =>
            setImage({
              ...(editor.getAttributes("mediaImage") as {
                mediaId: string;
                alt: string;
                caption: string;
                credit: string;
              }),
              edit: true,
            })
          }
        >
          Edit selected image alternative text, caption and credit
        </button>
      )}
      {notice && (
        <p className="editorial-inline-note" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="a-alert error" role="alert">
          {error}
        </p>
      )}
      <EditorContent editor={editor} />
      {picker && (
        <MediaPicker
          prefix={prefix}
          onClose={() => setPicker(false)}
          onSelect={(asset) => {
            setPicker(false);
            setImage({
              mediaId: asset.id,
              alt: asset.alt,
              caption: asset.caption,
              credit: asset.credit,
            });
          }}
        />
      )}
      {image && (
        <Dialog
          title={image.edit ? "Edit article image" : "Insert a private image"}
          onClose={() => setImage(null)}
        >
          <div className="a-form">
            <p>
              These alternatives, captions and credits belong to this article.
              The reusable library metadata stays unchanged.
            </p>
            <Field label="Article-specific alternative text">
              <textarea
                value={image.alt}
                maxLength={500}
                rows={2}
                onChange={(event) =>
                  setImage({ ...image, alt: event.target.value })
                }
              />
            </Field>
            <Field label="Article image caption">
              <textarea
                value={image.caption}
                maxLength={1000}
                rows={3}
                onChange={(event) =>
                  setImage({ ...image, caption: event.target.value })
                }
              />
            </Field>
            <Field label="Article image credit">
              <input
                value={image.credit}
                maxLength={300}
                onChange={(event) =>
                  setImage({ ...image, credit: event.target.value })
                }
              />
            </Field>
            <button
              className="a-button primary"
              type="button"
              onClick={() => {
                const { edit, ...attrs } = image;
                if (edit)
                  editor
                    .chain()
                    .focus()
                    .updateAttributes("mediaImage", attrs)
                    .run();
                else
                  editor
                    .chain()
                    .focus()
                    .insertContent({ type: "mediaImage", attrs })
                    .run();
                setImage(null);
              }}
            >
              Apply article image
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "link" && (
        <Dialog
          title="Link to a useful source or related article"
          onClose={() => setDialog(null)}
        >
          <div className="a-form">
            <Field label="Find an authorized draft">
              <input
                value={query}
                maxLength={80}
                onChange={(event) => setQuery(event.target.value)}
              />
            </Field>
            <button className="a-button" type="button" onClick={searchLinks}>
              Search draft links
            </button>
            {results.length > 0 && (
              <ul className="link-results">
                {results.map((result) => (
                  <li key={result.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setHref("/articles/" + result.slug);
                        setInternalId(result.id);
                      }}
                    >
                      {result.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Field label="Link URL">
              <input
                value={href}
                maxLength={2048}
                onChange={(event) => {
                  setHref(event.target.value);
                  setInternalId(null);
                }}
                placeholder="https://… or /internal-path"
              />
            </Field>
            <p>
              Linked drafts open through an authenticated private preview.
              HTTP(S) and safe internal paths are supported; scripts and
              arbitrary embeds are not.
            </p>
            <div className="dialog-actions">
              <button
                className="a-button"
                type="button"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .unsetLink()
                    .run();
                  setDialog(null);
                }}
              >
                Remove link
              </button>
              <button
                className="a-button primary"
                type="button"
                onClick={() => {
                  if (!safeLink(href)) {
                    setError("Enter a safe HTTP(S) or internal URL.");
                    return;
                  }
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .setLink({ href, articleId: internalId } as {
                      href: string;
                    })
                    .run();
                  setDialog(null);
                  setError("");
                }}
              >
                Apply link
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {dialog === "table" && (
        <Dialog
          title="Accessible article table"
          onClose={() => setDialog(null)}
        >
          <form
            className="a-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              if (!editor.isActive("table"))
                editor
                  .chain()
                  .focus()
                  .insertTable({
                    rows: Number(form.get("rows")),
                    cols: Number(form.get("cols")),
                    withHeaderRow: true,
                  })
                  .run();
              editor
                .chain()
                .focus()
                .updateAttributes("table", {
                  caption: String(form.get("caption")),
                })
                .run();
              setDialog(null);
            }}
          >
            <p>
              Tables use header cells and an optional descriptive caption. Keep
              them compact enough to read on narrow screens.
            </p>
            {!editor.isActive("table") && (
              <>
                <Field label="Table rows">
                  <input
                    name="rows"
                    type="number"
                    defaultValue={3}
                    min={1}
                    max={20}
                    required
                  />
                </Field>
                <Field label="Table columns">
                  <input
                    name="cols"
                    type="number"
                    defaultValue={3}
                    min={1}
                    max={10}
                    required
                  />
                </Field>
              </>
            )}
            <Field label="Table caption">
              <input
                name="caption"
                defaultValue={editor.getAttributes("table").caption ?? ""}
                maxLength={500}
              />
            </Field>
            {editor.isActive("table") && (
              <div className="table-commands">
                {[
                  ["Add row", () => editor.chain().focus().addRowAfter().run()],
                  [
                    "Delete row",
                    () => editor.chain().focus().deleteRow().run(),
                  ],
                  [
                    "Add column",
                    () => editor.chain().focus().addColumnAfter().run(),
                  ],
                  [
                    "Delete column",
                    () => editor.chain().focus().deleteColumn().run(),
                  ],
                  [
                    "Toggle header row",
                    () => editor.chain().focus().toggleHeaderRow().run(),
                  ],
                  [
                    "Merge cells",
                    () => editor.chain().focus().mergeCells().run(),
                  ],
                  [
                    "Split cell",
                    () => editor.chain().focus().splitCell().run(),
                  ],
                  [
                    "Delete table",
                    () => {
                      editor.chain().focus().deleteTable().run();
                      setDialog(null);
                    },
                  ],
                ].map(([label, action]) => (
                  <button
                    key={String(label)}
                    className="a-button"
                    type="button"
                    onClick={action as () => void}
                  >
                    {String(label)}
                  </button>
                ))}
              </div>
            )}
            <button className="a-button primary">
              {editor.isActive("table")
                ? "Save table caption"
                : "Insert table with headers"}
            </button>
          </form>
        </Dialog>
      )}
      {dialog === "find" && (
        <Dialog title="Find and replace text" onClose={() => setDialog(null)}>
          <div className="a-form">
            <Field label="Find exact text">
              <input
                value={find}
                onChange={(event) => setFind(event.target.value)}
                maxLength={200}
              />
            </Field>
            <Field label="Replace with">
              <input
                value={replace}
                onChange={(event) => setReplace(event.target.value)}
                maxLength={200}
              />
            </Field>
            <p>
              Case-sensitive matches are replaced within text segments,
              preserving the surrounding structure and marks. Undo remains
              available.
            </p>
            <button
              className="a-button primary"
              type="button"
              disabled={!find}
              onClick={replaceText}
            >
              Replace matches
            </button>
          </div>
        </Dialog>
      )}
      {(dialog === "markdown" || dialog === "export") && (
        <Dialog
          title={
            dialog === "export"
              ? "Export Markdown"
              : "Preview Markdown conversion"
          }
          onClose={() => setDialog(null)}
        >
          <div className="a-form">
            <p className="conversion-warning">
              Markdown is a portable, lossy format. Underlines, merged cells,
              table captions, callout styling and rich image metadata may not
              round-trip. Private images export as labeled references; external
              images must be uploaded separately. Structured JSON remains
              authoritative.
            </p>
            <Field
              label={dialog === "export" ? "Markdown export" : "Markdown input"}
            >
              <textarea
                value={markdown}
                maxLength={400000}
                rows={12}
                readOnly={dialog === "export"}
                onChange={(event) => {
                  setMarkdown(event.target.value);
                  setImported(null);
                }}
              />
            </Field>
            {dialog === "markdown" && (
              <>
                <Field label="Import a Markdown file">
                  <input
                    type="file"
                    accept=".md,text/markdown,text/plain"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (file.size > 400000) {
                        setError("Markdown exceeds the import limit.");
                        return;
                      }
                      setMarkdown(await file.text());
                      setImported(null);
                    }}
                  />
                </Field>
                <button
                  className="a-button"
                  type="button"
                  onClick={() => {
                    try {
                      if (/<\/?[a-z][^>]*>/i.test(markdown))
                        throw new Error(
                          "Raw HTML is not imported. Remove HTML tags before conversion.",
                        );
                      const clean = markdown
                        .replace(/^# /gm, "## ")
                        .replace(
                          /!\[([^\]]*)\]\([^)]*\)/g,
                          "[Image omitted: $1 — choose it from the private media library]",
                        );
                      setImported(parseDocument(manager.parse(clean)));
                      setError("");
                    } catch (failure) {
                      setError(
                        failure instanceof Error
                          ? failure.message
                          : "Markdown could not be converted safely.",
                      );
                    }
                  }}
                >
                  Preview conversion
                </button>
                {imported && (
                  <>
                    <pre className="conversion-preview">
                      {documentFacts(structuredClone(imported)).plainText}
                    </pre>
                    <button
                      className="a-button primary"
                      type="button"
                      onClick={() => {
                        if (pasteMode)
                          editor
                            .chain()
                            .focus()
                            .insertContent(imported.content ?? [])
                            .run();
                        else editor.commands.setContent(imported);
                        setDialog(null);
                        setNotice(
                          "Markdown converted with the displayed limitations. Review headings, tables and media before saving.",
                        );
                      }}
                    >
                      {pasteMode
                        ? "Insert reviewed Markdown"
                        : "Replace body with reviewed Markdown"}
                    </button>
                  </>
                )}
              </>
            )}
            {dialog === "export" && (
              <button
                className="a-button primary"
                type="button"
                onClick={() => {
                  const url = URL.createObjectURL(
                    new Blob([markdown], {
                      type: "text/markdown;charset=utf-8",
                    }),
                  );
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "article-draft.md";
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 0);
                }}
              >
                Download Markdown
              </button>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
