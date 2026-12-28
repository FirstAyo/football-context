"use client";
import { SnapshotComparison } from "./snapshot-comparison";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import type { Editor } from "@tiptap/react";
import {
  Save,
  Eye,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  ImagePlus,
  Plus,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { AdminShell } from "../admin/shell";
import { Dialog, Field, PageHeader, Status } from "../admin/primitives";
import { usePreference } from "../admin/preferences";
import {
  emptyDocument,
  documentFacts,
  type ArticleInput,
  type EditorialNode,
} from "@/lib/editorial/content";
import { useDraft } from "./use-draft";
import { EntitySelector } from "./entity-selector";
import { MediaPicker } from "./media-picker";
import type { ArticleDetail, Lookups, ShellProps } from "./types";
import { PublishingPanel } from "./publishing-panel";
import { emptyFootball } from "@/lib/football/contracts";
import { FootballPlacementPanel } from "../football/placement-panel";
const RichEditor = dynamic(() => import("./rich-editor"), {
  ssr: false,
  loading: () => (
    <p className="editor-loading" role="status">
      Loading the writing tools…
    </p>
  ),
});
function newDraft(lookups: Lookups): ArticleInput {
  return {
    title: "",
    subtitle: "",
    excerpt: "",
    slug: "",
    contentType: "article",
    categoryId:
      lookups.collections.find((c) => c.kind === "category" && !c.archivedAt)
        ?.id ?? "",
    schemaVersion: 1,
    body: structuredClone(emptyDocument),
    tagIds: [],
    topicIds: [],
    series: [],
    authors: [],
    sources: [],
    featuredImageId: null,
    featuredAlt: "",
    socialImageId: null,
    seoTitle: "",
    seoDescription: "",
    socialTitle: "",
    socialDescription: "",
    canonicalOverride: "",
    canonicalReason: "",
    intendedIndexing: true,
    football: emptyFootball(),
  };
}
export function EditorScreen({
  shell,
  name,
  prefix,
  authPath,
  article,
  lookups,
  publicOrigin,
}: {
  article: ArticleDetail | null;
  lookups: Lookups;
  publicOrigin: string;
} & ShellProps) {
  const [initial] = useState(() => article?.snapshot ?? newDraft(lookups)); // Preserve unsaved state during unrelated server refreshes.
  const archived = Boolean(article?.archivedAt || article?.deletedAt);
  const [reviewLocked, setReviewLocked] = useState(false);
  const canEdit =
    (article?.canEdit ?? shell.permissions.includes("articles.create")) &&
    !archived &&
    !reviewLocked;
  const canSeo =
    (article?.canSeo ?? shell.permissions.includes("seo.edit")) &&
    !archived &&
    !reviewLocked;
  const [contentValid, setContentValid] = useState(true);
  const [footballValid, setFootballValid] = useState(true);
  const draft = useDraft({
    prefix,
    initial,
    id: article?.id ?? null,
    version: article?.version ?? null,
    enabled: canEdit || canSeo,
    valid: contentValid && footballValid,
  });
  const [manualSlug, setManualSlug] = useState(Boolean(article));
  const [editor, setEditor] = useState<Editor | null>(null);
  const [settings, setSettings] = useState(true);
  const [writing, setWriting] = usePreference("studio-writing", "normal");
  const [imagePicker, setImagePicker] = useState<"featured" | "social" | null>(
    null,
  );
  const [historical, setHistorical] = useState<ArticleDetail | null>(null);
  const [revisionError, setRevisionError] = useState("");
  const [restore, setRestore] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisionList, setRevisionList] = useState(article?.revisions ?? []);
  const form = draft.form;
  const facts = useMemo(
    () => documentFacts(structuredClone(form.body)),
    [form.body],
  );
  const change = <K extends keyof ArticleInput>(
    key: K,
    value: ArticleInput[K],
  ) => draft.setForm((current) => ({ ...current, [key]: value }));
  const missingAlt: number = useMemo(() => {
    let count = 0;
    const walk = (node: EditorialNode) => {
      if (node.type === "mediaImage" && !String(node.attrs?.alt ?? "").trim())
        count++;
      for (const child of node.content ?? []) walk(child);
    };
    walk(form.body);
    return count;
  }, [form.body]);
  async function preview(view: string) {
    if (!draft.id || draft.dirty) {
      const result = await draft.save("manual");
      if (!result?.settled) return;
      draft.prepareNavigation();
      window.location.assign(
        prefix + `/articles/${result.id}/preview?view=${view}`,
      );
    } else {
      draft.prepareNavigation();
      window.location.assign(
        prefix + `/articles/${draft.id}/preview?view=${view}`,
      );
    }
  }
  async function restoreRevision() {
    if (!historical || !draft.id) return;
    setRestoring(true);
    setRevisionError("");
    try {
      const revisionId = historical.selectedRevisionId;
      if (!revisionId)
        throw new Error("Select a revision again before restoration.");
      const response = await fetch(prefix + "/api/editorial/article-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore-revision",
          ids: [draft.id],
          versions: { [draft.id]: draft.version },
          revisionId,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Restoration failed");
      draft.clearRecovery();
      draft.prepareNavigation();
      window.location.reload();
    } catch (failure) {
      setRevisionError(
        failure instanceof Error ? failure.message : "Restoration failed",
      );
    } finally {
      setRestoring(false);
    }
  }
  if (draft.locked)
    return (
      <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
        <PageHeader
          eyebrow="Access changed"
          title="Verify access before continuing."
          description="Encrypted recovery cannot be reopened without a current, authorized session."
        />
        <p role="alert">{draft.error}</p>
        <a className="a-button primary" href={prefix + "/login"}>
          Sign in again
        </a>
      </AdminShell>
    );
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <div
        className="editorial-editor"
        data-distraction={writing === "focused"}
      >
        <PageHeader
          eyebrow="Private draft / Writing workspace"
          title={form.title || "Your next original story."}
          description={
            archived
              ? "This retained draft is read-only. Restore it from the article directory before editing."
              : "One original article. A clear category. Your draft stays private."
          }
        >
          <button
            className="a-icon"
            aria-label={
              writing === "focused"
                ? "Exit distraction-free mode"
                : "Enter distraction-free mode"
            }
            onClick={() =>
              setWriting(writing === "focused" ? "normal" : "focused")
            }
          >
            {writing === "focused" ? (
              <Minimize2 size={17} />
            ) : (
              <Maximize2 size={17} />
            )}
          </button>
          <button
            className="a-icon"
            aria-label={
              settings ? "Hide article settings" : "Show article settings"
            }
            onClick={() => setSettings(!settings)}
          >
            {settings ? (
              <PanelRightClose size={17} />
            ) : (
              <PanelRightOpen size={17} />
            )}
          </button>
          <button
            className="a-button"
            disabled={!contentValid || draft.state === "saving"}
            onClick={() => preview("desktop")}
          >
            <Eye size={15} /> Preview
          </button>
          <button
            className="a-button primary"
            disabled={
              !contentValid || (!canEdit && !canSeo) || draft.state === "saving"
            }
            onClick={() => draft.save("manual")}
          >
            <Save size={15} />
            {draft.state === "saving" ? "Saving…" : "Save draft"}
          </button>
        </PageHeader>
        <div className="draft-status" role="status">
          <Status good={!draft.dirty && Boolean(draft.id)}>
            {draft.state === "saving"
              ? "Saving securely"
              : draft.state === "conflict"
                ? "Version conflict"
                : draft.state === "failed"
                  ? "Save failed — retry manually"
                  : draft.state === "incomplete"
                    ? "Complete required fields to resume autosave"
                    : draft.dirty
                      ? "Unsaved changes"
                      : draft.id
                        ? "Saved privately"
                        : "New draft"}
          </Status>
          <span>
            {draft.version ? `Version ${draft.version}` : "Not saved yet"}
          </span>
          <span>
            {facts.wordCount} words · About {facts.readingMinutes} min read
          </span>
          {draft.lastSaved && (
            <time dateTime={draft.lastSaved}>
              Saved {new Date(draft.lastSaved).toISOString().slice(11, 19)} UTC
            </time>
          )}
        </div>
        {draft.error && (
          <p className="a-alert error" role="alert">
            {draft.error}
          </p>
        )}
        <div className="writing-layout" data-settings={settings}>
          <section className="writing-canvas" aria-label="Article draft">
            <div className="title-fields">
              <Field label="Article title">
                <input
                  className="article-title-input"
                  value={form.title}
                  maxLength={240}
                  placeholder="Find the angle. Write the headline."
                  disabled={!canEdit}
                  onChange={(event) => {
                    const title = event.target.value;
                    draft.setForm((current) => ({
                      ...current,
                      title,
                      ...(!manualSlug && !draft.id
                        ? {
                            slug: title
                              .normalize("NFKD")
                              .replace(/[\u0300-\u036f]/g, "")
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-|-$/g, "")
                              .slice(0, 140),
                          }
                        : {}),
                    }));
                  }}
                />
              </Field>
              <Field label="Subtitle (optional)">
                <input
                  value={form.subtitle}
                  maxLength={300}
                  placeholder="Add context beneath the headline"
                  disabled={!canEdit}
                  onChange={(event) => change("subtitle", event.target.value)}
                />
              </Field>
              <Field label="Excerpt">
                <textarea
                  value={form.excerpt}
                  maxLength={1000}
                  rows={3}
                  placeholder="A concise introduction for future article discovery"
                  disabled={!canEdit}
                  onChange={(event) => change("excerpt", event.target.value)}
                />
              </Field>
            </div>
            <RichEditor
              body={form.body}
              prefix={prefix}
              readOnly={!canEdit}
              onChange={(body) => change("body", body)}
              onReady={setEditor}
              onValidityChange={setContentValid}
            />
            <div className="writing-footnote">
              <span>{draft.recoveryStatus}</span>
              <span>Structured content · Schema 1</span>
            </div>
          </section>
          {settings && (
            <aside className="article-settings" aria-label="Article settings">
              <PublishingPanel
                prefix={prefix}
                id={draft.id}
                version={draft.version}
                dirty={draft.dirty}
                busy={draft.state === "saving"}
                onSave={() => draft.save("manual")}
                onReviewLockChange={setReviewLocked}
              />
              {shell.permissions.includes("football.view") && (
                <FootballPlacementPanel
                  prefix={prefix}
                  id={draft.id}
                  article={form}
                  disabled={
                    !canEdit ||
                    !shell.permissions.includes("articles.associate")
                  }
                  onChange={(value) => change("football", value)}
                  onValidityChange={setFootballValid}
                />
              )}
              <details open>
                <summary>Organization</summary>
                <div className="settings-section">
                  <Field label="Primary category">
                    <select
                      value={form.categoryId}
                      disabled={!canEdit}
                      onChange={(event) =>
                        change("categoryId", event.target.value)
                      }
                    >
                      <option value="">Choose a category</option>
                      {lookups.collections
                        .filter(
                          (c) =>
                            c.kind === "category" &&
                            (!c.archivedAt || c.id === form.categoryId),
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.archivedAt ? " (archived)" : ""}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="Editorial content type">
                    <input
                      value={form.contentType}
                      maxLength={40}
                      disabled={!canEdit}
                      onChange={(event) =>
                        change("contentType", event.target.value)
                      }
                    />
                  </Field>
                  <EntitySelector
                    label="Tags"
                    kind="tag"
                    prefix={prefix}
                    selected={form.tagIds}
                    known={lookups.collections.filter(
                      (c) => c.kind === "tag" && !c.archivedAt,
                    )}
                    disabled={!canEdit}
                    onChange={(ids) => change("tagIds", ids)}
                  />
                  <EntitySelector
                    label="Knowledge topics"
                    kind="topic"
                    prefix={prefix}
                    selected={form.topicIds}
                    known={lookups.collections.filter(
                      (c) => c.kind === "topic" && !c.archivedAt,
                    )}
                    disabled={!canEdit}
                    onChange={(ids) => change("topicIds", ids)}
                  />
                  <EntitySelector
                    label="Authors"
                    kind="author"
                    prefix={prefix}
                    selected={form.authors.map((a) => a.id)}
                    known={lookups.authors.filter((a) => !a.archivedAt)}
                    disabled={!canEdit}
                    onChange={(ids) =>
                      change(
                        "authors",
                        ids.map(
                          (id) =>
                            form.authors.find((a) => a.id === id) ?? {
                              id,
                              contribution: "Author",
                            },
                        ),
                      )
                    }
                  />
                  {form.authors.map((byline, index) => (
                    <div className="byline-editor" key={byline.id}>
                      <Field label={`Contributor ${index + 1} role`}>
                        <input
                          value={byline.contribution}
                          maxLength={40}
                          disabled={!canEdit}
                          onChange={(event) =>
                            change(
                              "authors",
                              form.authors.map((a, i) =>
                                i === index
                                  ? { ...a, contribution: event.target.value }
                                  : a,
                              ),
                            )
                          }
                        />
                      </Field>
                      <button
                        className="a-icon"
                        aria-label={`Move contributor ${index + 1} up`}
                        disabled={!canEdit || index === 0}
                        onClick={() => {
                          const bylines = [...form.authors];
                          [bylines[index - 1], bylines[index]] = [
                            bylines[index],
                            bylines[index - 1],
                          ];
                          change("authors", bylines);
                        }}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        className="a-icon"
                        aria-label={`Move contributor ${index + 1} down`}
                        disabled={!canEdit || index === form.authors.length - 1}
                        onClick={() => {
                          const bylines = [...form.authors];
                          [bylines[index + 1], bylines[index]] = [
                            bylines[index],
                            bylines[index + 1],
                          ];
                          change("authors", bylines);
                        }}
                      >
                        <ArrowDown size={14} />
                      </button>
                    </div>
                  ))}
                  <fieldset className="series-selections">
                    <legend>Article series</legend>
                    {lookups.collections
                      .filter(
                        (c) =>
                          c.kind === "series" &&
                          (!c.archivedAt ||
                            form.series.some((s) => s.id === c.id)),
                      )
                      .map((series) => (
                        <div key={series.id}>
                          <label>
                            <input
                              type="checkbox"
                              checked={form.series.some(
                                (s) => s.id === series.id,
                              )}
                              disabled={
                                !canEdit ||
                                !shell.permissions.includes("series.manage") ||
                                !shell.permissions.includes("articles.read-any")
                              }
                              onChange={(event) =>
                                change(
                                  "series",
                                  event.target.checked
                                    ? [
                                        ...form.series,
                                        { id: series.id, position: 1 },
                                      ]
                                    : form.series.filter(
                                        (s) => s.id !== series.id,
                                      ),
                                )
                              }
                            />
                            {series.name}
                          </label>
                          {form.series.some((s) => s.id === series.id) && (
                            <Field label={`Chapter position in ${series.name}`}>
                              <input
                                type="number"
                                min={1}
                                max={500}
                                value={
                                  form.series.find((s) => s.id === series.id)
                                    ?.position ?? 1
                                }
                                disabled={
                                  !canEdit ||
                                  !shell.permissions.includes("series.manage")
                                }
                                onChange={(event) =>
                                  change(
                                    "series",
                                    form.series.map((s) =>
                                      s.id === series.id
                                        ? {
                                            ...s,
                                            position: Number(
                                              event.target.value,
                                            ),
                                          }
                                        : s,
                                    ),
                                  )
                                }
                              />
                            </Field>
                          )}
                        </div>
                      ))}
                    {!lookups.collections.some((c) => c.kind === "series") && (
                      <p>No series have been created.</p>
                    )}
                  </fieldset>
                  <p className="organization-summary">
                    These associations prepare future discovery after
                    publication. Editors manage chapter positions.
                  </p>
                </div>
              </details>
              <details>
                <summary>Featured image</summary>
                <div className="settings-section">
                  {form.featuredImageId ? (
                    <Image
                      unoptimized
                      src={
                        prefix +
                        `/api/editorial/media/${form.featuredImageId}/file?variant=thumb`
                      }
                      width={480}
                      height={280}
                      alt={form.featuredAlt}
                    />
                  ) : (
                    <p>No featured image selected.</p>
                  )}
                  <button
                    className="a-button"
                    disabled={!canEdit}
                    onClick={() => setImagePicker("featured")}
                  >
                    <ImagePlus size={15} /> Choose private image
                  </button>
                  {form.featuredImageId && (
                    <>
                      <Field label="Featured image alternative text override">
                        <textarea
                          value={form.featuredAlt}
                          maxLength={500}
                          rows={2}
                          disabled={!canEdit}
                          onChange={(event) =>
                            change("featuredAlt", event.target.value)
                          }
                        />
                      </Field>
                      <button
                        className="a-text-button"
                        disabled={!canEdit}
                        onClick={() =>
                          draft.setForm((current) => ({
                            ...current,
                            featuredImageId: null,
                            featuredAlt: "",
                          }))
                        }
                      >
                        Remove featured image
                      </button>
                    </>
                  )}
                </div>
              </details>
              <details>
                <summary>SEO & social preview</summary>
                <div className="settings-section">
                  <Field label="Article slug">
                    <input
                      value={form.slug}
                      maxLength={140}
                      disabled={!canEdit}
                      onChange={(event) => {
                        setManualSlug(true);
                        change("slug", event.target.value);
                      }}
                    />
                  </Field>
                  <p className="canonical-intent">
                    Intended canonical URL:{" "}
                    <code>{publicOrigin + "/articles/" + form.slug}</code>
                  </p>
                  {(
                    [
                      ["seoTitle", "Meta title", 240],
                      ["seoDescription", "Meta description", 1000],
                      ["socialTitle", "Social title", 240],
                      ["socialDescription", "Social description", 1000],
                    ] as const
                  ).map(([key, label, max]) => (
                    <Field
                      key={key}
                      label={`${label} (${form[key].length} characters)`}
                    >
                      <textarea
                        value={form[key]}
                        maxLength={max}
                        rows={key.includes("Description") ? 3 : 2}
                        disabled={!canSeo}
                        onChange={(event) => change(key, event.target.value)}
                      />
                    </Field>
                  ))}
                  <div className="search-result-preview">
                    <small>
                      {publicOrigin}/articles/{form.slug}
                    </small>
                    <strong>
                      {form.seoTitle || form.title || "Article title"}
                    </strong>
                    <p>
                      {form.seoDescription ||
                        form.excerpt ||
                        "Add a clear, useful description."}
                    </p>
                  </div>
                  <div className="social-result-preview">
                    <strong>
                      {form.socialTitle || form.title || "Social sharing title"}
                    </strong>
                    <p>
                      {form.socialDescription ||
                        form.excerpt ||
                        "Your description appears here."}
                    </p>
                  </div>
                  <button
                    className="a-button"
                    disabled={!canSeo}
                    onClick={() => setImagePicker("social")}
                  >
                    Choose social image
                  </button>
                  {form.socialImageId && (
                    <>
                      <Image
                        unoptimized
                        src={
                          prefix +
                          `/api/editorial/media/${form.socialImageId}/file?variant=thumb`
                        }
                        width={240}
                        height={140}
                        alt="Selected social image"
                      />
                      <button
                        className="a-text-button"
                        disabled={!canSeo}
                        onClick={() => change("socialImageId", null)}
                      >
                        Remove social image
                      </button>
                    </>
                  )}
                  <Field label="Controlled canonical override">
                    <input
                      value={form.canonicalOverride}
                      maxLength={2048}
                      disabled={!canSeo}
                      onChange={(event) =>
                        change("canonicalOverride", event.target.value)
                      }
                    />
                  </Field>
                  {form.canonicalOverride && (
                    <Field label="Canonical override justification">
                      <textarea
                        value={form.canonicalReason}
                        maxLength={500}
                        minLength={20}
                        disabled={!canSeo}
                        onChange={(event) =>
                          change("canonicalReason", event.target.value)
                        }
                      />
                    </Field>
                  )}
                  <label className="editorial-check">
                    <input
                      type="checkbox"
                      checked={form.intendedIndexing}
                      disabled={!canSeo}
                      onChange={(event) =>
                        change("intendedIndexing", event.target.checked)
                      }
                    />{" "}
                    Intended future indexing preference
                  </label>
                  <p>
                    Drafts and previews are always private and noindex. Lengths
                    and previews are editorial guidance, not ranking guarantees.
                  </p>
                  <ul className="seo-guidance">
                    <li>
                      {facts.headings.some((h, index) =>
                        index === 0
                          ? h.level !== 2
                          : h.level > facts.headings[index - 1].level + 1,
                      )
                        ? "Review heading levels: start with H2 and avoid skipped levels."
                        : "Body headings stay within H2–H6."}
                    </li>
                    <li>
                      {missingAlt
                        ? `${missingAlt} inline images need alternative text review.`
                        : "No missing inline-image alternatives detected."}
                    </li>
                    <li>
                      {facts.articleLinks.length
                        ? `${facts.articleLinks.length} internal draft links selected.`
                        : "Consider adding useful internal links where they help readers."}
                    </li>
                  </ul>
                </div>
              </details>
              <details>
                <summary>Sources & references</summary>
                <div className="settings-section">
                  {form.sources.map((source, index) => (
                    <fieldset className="source-editor" key={index}>
                      <legend>Source {index + 1}</legend>
                      <Field label={`Source ${index + 1} label`}>
                        <input
                          value={source.label}
                          maxLength={200}
                          disabled={!canEdit}
                          onChange={(event) =>
                            change(
                              "sources",
                              form.sources.map((s, i) =>
                                i === index
                                  ? { ...s, label: event.target.value }
                                  : s,
                              ),
                            )
                          }
                        />
                      </Field>
                      <Field label={`Source ${index + 1} URL`}>
                        <input
                          value={source.url}
                          maxLength={2048}
                          disabled={!canEdit}
                          onChange={(event) =>
                            change(
                              "sources",
                              form.sources.map((s, i) =>
                                i === index
                                  ? { ...s, url: event.target.value }
                                  : s,
                              ),
                            )
                          }
                        />
                      </Field>
                      <Field label={`Source ${index + 1} access date`}>
                        <input
                          type="date"
                          value={source.accessedOn}
                          disabled={!canEdit}
                          onChange={(event) =>
                            change(
                              "sources",
                              form.sources.map((s, i) =>
                                i === index
                                  ? { ...s, accessedOn: event.target.value }
                                  : s,
                              ),
                            )
                          }
                        />
                      </Field>
                      <button
                        className="a-text-button"
                        disabled={!canEdit}
                        onClick={() =>
                          change(
                            "sources",
                            form.sources.filter((_, i) => i !== index),
                          )
                        }
                      >
                        Remove source {index + 1}
                      </button>
                    </fieldset>
                  ))}
                  <button
                    className="a-button"
                    disabled={!canEdit || form.sources.length >= 50}
                    onClick={() =>
                      change("sources", [
                        ...form.sources,
                        { label: "", url: "", accessedOn: "" },
                      ])
                    }
                  >
                    <Plus size={14} /> Add source
                  </button>
                </div>
              </details>
              <details>
                <summary>Table of contents</summary>
                <div className="settings-section">
                  {!facts.headings.length ? (
                    <p>H2–H6 headings appear here as you write.</p>
                  ) : (
                    <ol className="editor-toc">
                      {facts.headings.map((heading, index) => (
                        <li key={heading.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (!editor) return;
                              let currentIndex = 0;
                              editor.state.doc.descendants((node, pos) => {
                                if (node.type.name === "heading") {
                                  if (currentIndex === index)
                                    editor
                                      .chain()
                                      .focus()
                                      .setTextSelection(pos + 1)
                                      .scrollIntoView()
                                      .run();
                                  currentIndex++;
                                }
                              });
                            }}
                          >
                            {heading.text || "Untitled heading"}{" "}
                            <small>H{heading.level}</small>
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </details>
              <details>
                <summary>Revisions & private preview</summary>
                <div className="settings-section">
                  <p>
                    Autosave checkpoints are spaced five minutes apart; manual
                    saves and restoration retain meaningful snapshots. Up to 100
                    revisions are retained.
                  </p>
                  <button
                    className="a-button"
                    disabled={!draft.id}
                    onClick={async () => {
                      try {
                        const response = await fetch(
                          prefix + "/api/editorial/articles/" + draft.id,
                        );
                        if (!response.ok) throw new Error();
                        setRevisionList((await response.json()).revisions);
                        setRevisionsOpen(true);
                      } catch {
                        setRevisionError(
                          "Revision history could not be loaded.",
                        );
                      }
                    }}
                  >
                    Review revision history
                  </button>
                  <button
                    className="a-button"
                    disabled={draft.state === "saving"}
                    onClick={() => preview("mobile")}
                  >
                    Save and preview mobile
                  </button>
                  {revisionError && <p role="alert">{revisionError}</p>}
                </div>
              </details>
            </aside>
          )}
        </div>
        {imagePicker && (
          <MediaPicker
            prefix={prefix}
            onClose={() => setImagePicker(null)}
            onSelect={(asset) => {
              if (imagePicker === "featured")
                draft.setForm((current) => ({
                  ...current,
                  featuredImageId: asset.id,
                  featuredAlt: asset.alt,
                }));
              else change("socialImageId", asset.id);
              setImagePicker(null);
            }}
          />
        )}
        {draft.candidate && (
          <Dialog title="Recover unsaved edits?" onClose={draft.discard}>
            <div className="a-form">
              <p>
                An encrypted recovery record was found for this authenticated
                session. It was based on version{" "}
                {draft.candidate.version ?? "new"}; the server is at version{" "}
                {draft.version ?? "new"}. Recovery does not bypass conflict
                checks.
              </p>
              <SnapshotComparison
                left={initial}
                right={draft.candidate.article}
              />
              <div className="dialog-actions">
                <button className="a-button" onClick={draft.discard}>
                  Discard recovery
                </button>
                <button className="a-button primary" onClick={draft.recover}>
                  Recover edits for review
                </button>
              </div>
            </div>
          </Dialog>
        )}
        {draft.conflict && (
          <Dialog
            title="A newer draft version exists"
            onClose={() => draft.setConflict(null)}
          >
            <div className="a-form">
              <p>
                Your edits were not overwritten or saved over someone else's
                changes. Compare the current server version{" "}
                {draft.conflict.version} with your local work.
              </p>
              <SnapshotComparison left={draft.conflict.snapshot} right={form} />
              <div className="dialog-actions">
                <button className="a-button" onClick={draft.useServer}>
                  Discard local edits and load server
                </button>
                <button
                  className="a-button primary"
                  onClick={draft.reviewAgainstLatest}
                >
                  Use reviewed edits against latest
                </button>
              </div>
            </div>
          </Dialog>
        )}
        {revisionsOpen && (
          <Dialog
            title="Article revision history"
            onClose={() => setRevisionsOpen(false)}
          >
            <div className="a-form">
              {!revisionList.length ? (
                <p>Save the draft to create its first revision.</p>
              ) : (
                <ol className="revision-list">
                  {revisionList.map((revision) => (
                    <li key={revision.id}>
                      <div>
                        <strong>
                          Version {revision.version} · {revision.reason}
                        </strong>
                        <span>
                          {revision.author} ·{" "}
                          {new Date(revision.createdAt)
                            .toISOString()
                            .replace("T", " ")
                            .slice(0, 16)}{" "}
                          UTC
                        </span>
                      </div>
                      <button
                        className="a-button"
                        onClick={async () => {
                          setRevisionError("");
                          try {
                            const response = await fetch(
                              prefix +
                                `/api/editorial/articles/${draft.id}?revision=${revision.id}`,
                            );
                            if (!response.ok) throw new Error();
                            const result = await response.json();
                            setHistorical({
                              ...result,
                              selectedRevisionId: revision.id,
                            });
                            setRevisionsOpen(false);
                          } catch {
                            setRevisionError(
                              "Revision unavailable. Check your access or retry.",
                            );
                          }
                        }}
                      >
                        Compare & preview
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              {revisionError && <p role="alert">{revisionError}</p>}
            </div>
          </Dialog>
        )}
        {historical && (
          <Dialog
            title="Compare and preview a historical revision"
            onClose={() => setHistorical(null)}
          >
            <div className="a-form">
              <SnapshotComparison left={form} right={historical.snapshot} />
              <details>
                <summary>Historical rendered body</summary>
                <div
                  className="article-prose revision-preview"
                  dangerouslySetInnerHTML={{ __html: historical.rendered.html }}
                />
              </details>
              {canEdit && shell.permissions.includes("revisions.restore") && (
                <button className="a-button" onClick={() => setRestore(true)}>
                  Restore as a new revision
                </button>
              )}
              {restore && (
                <div className="a-alert">
                  <p>
                    Restoration creates a new revision and preserves intervening
                    history. Any unsaved local edits will be discarded after you
                    confirm. Concurrent server changes still cancel restoration.
                  </p>
                  <button
                    className="a-button primary"
                    disabled={restoring}
                    onClick={restoreRevision}
                  >
                    Confirm revision restoration
                  </button>
                  <button
                    className="a-text-button"
                    onClick={() => setRestore(false)}
                  >
                    Cancel restoration
                  </button>
                </div>
              )}
              {revisionError && <p role="alert">{revisionError}</p>}
            </div>
          </Dialog>
        )}
      </div>
    </AdminShell>
  );
}
