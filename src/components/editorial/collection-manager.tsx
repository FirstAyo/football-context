"use client";
import { useState, type SubmitEvent } from "react";
import Image from "next/image";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  GripVertical,
  ImagePlus,
} from "lucide-react";
import { AdminShell } from "../admin/shell";
import {
  Dialog,
  Field,
  EmptyState,
  Menu,
  PageHeader,
  Pagination,
  SearchField,
  Status,
  Table,
} from "../admin/primitives";
import { useEditorialCommand } from "./commands";
import { EditorialFeedback, pageHref } from "./shared";
import type { ShellProps, CollectionList, Lookups } from "./types";
import type { CollectionKind } from "@/lib/editorial/content";
import { slugify } from "@/lib/editorial/content";
import { MediaPicker } from "./media-picker";
type CollectionRow = CollectionList["rows"][number];
const labels: Record<
  CollectionKind,
  { singular: string; plural: string; description: string }
> = {
  category: {
    singular: "Category",
    plural: "Categories",
    description:
      "One primary category gives every article a clear editorial home.",
  },
  tag: {
    singular: "Tag",
    plural: "Tags",
    description:
      "Reusable labels connect stories without creating duplicate articles.",
  },
  topic: {
    singular: "Knowledge topic",
    plural: "Knowledge Topics",
    description:
      "Organize evergreen learning paths separately from news categories.",
  },
  series: {
    singular: "Article series",
    plural: "Article Series",
    description:
      "Build ordered collections with a distinct introduction and chapter sequence.",
  },
};
export function CollectionManager({
  shell,
  name,
  prefix,
  authPath,
  kind,
  data,
  lookups,
}: {
  kind: CollectionKind;
  data: CollectionList;
  lookups: Lookups;
} & ShellProps) {
  const command = useEditorialCommand(prefix);
  const copy = labels[kind];
  const resource =
    kind === "category"
      ? "categories"
      : kind === "tag"
        ? "tags"
        : kind === "topic"
          ? "topics"
          : "series";
  const [editing, setEditing] = useState<CollectionRow | "new" | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<{
    action: string;
    ids: string[];
  } | null>(null);
  const [target, setTarget] = useState("");
  const [chapters, setChapters] = useState<{
    seriesId: string;
    items: { id: string; title: string; position: number | null }[];
  } | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  async function openChapters(row: CollectionRow) {
    command.clear();
    try {
      const result = await fetch(
        prefix + `/api/editorial/series/${row.id}/members`,
      );
      if (!result.ok) throw new Error();
      setChapters({ seriesId: row.id, items: await result.json() });
    } catch {
      setConfirmation(null);
      command.fail(
        "Chapter list is unavailable. Check your access or try again.",
      );
    }
  }
  function move(from: number, to: number) {
    if (!chapters || to < 0 || to >= chapters.items.length) return;
    const items = [...chapters.items];
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    setChapters({ ...chapters, items });
  }
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <EditorialFeedback command={command} />
      <PageHeader
        eyebrow="Content organization"
        title={copy.plural}
        description={copy.description}
      >
        <button
          className="a-button primary"
          onClick={() => {
            command.clear();
            setEditing("new");
          }}
        >
          <Plus size={16} /> Create {copy.singular.toLowerCase()}
        </button>
      </PageHeader>
      <form className="a-filters" method="get">
        <SearchField
          value={data.query.q}
          placeholder={`Search ${copy.plural.toLowerCase()}`}
        />
        <label>
          <span className="sr-only">Lifecycle filter</span>
          <select name="status" defaultValue={data.query.status}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Collection sort</span>
          <select name="sort" defaultValue={data.query.sort}>
            <option value="order">Display order</option>
            <option value="name">Name A–Z</option>
            <option value="newest">Newest first</option>
          </select>
        </label>
        <button className="a-button">Apply</button>
        <a className="a-text-button" href={prefix + "/" + resource}>
          Reset
        </a>
      </form>
      {selected.length > 0 && (
        <div className="editorial-bulk">
          <strong>{selected.length} selected</strong>
          <button
            className="a-button"
            onClick={() =>
              setConfirmation({ action: "archive", ids: selected })
            }
          >
            Archive selected
          </button>
          {kind === "tag" &&
            shell.permissions.includes("articles.edit-any") && (
              <button
                className="a-button"
                onClick={() => {
                  setTarget("");
                  setConfirmation({ action: "merge", ids: selected });
                }}
              >
                Merge selected tags
              </button>
            )}
          <button className="a-text-button" onClick={() => setSelected([])}>
            Clear
          </button>
        </div>
      )}
      <section className="a-panel directory-panel">
        {!data.rows.length ? (
          <EmptyState title={`No ${copy.plural.toLowerCase()} found`}>
            Create a record or adjust the filters. These records do not publish
            public pages in this phase.
          </EmptyState>
        ) : (
          <Table
            caption={copy.plural}
            headings={[
              "Select",
              copy.singular,
              "Usage",
              "Order",
              "State",
              "Actions",
            ]}
          >
            {data.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${row.name}`}
                    checked={selected.includes(row.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, row.id]
                          : selected.filter((id) => id !== row.id),
                      )
                    }
                  />
                </td>
                <td>
                  <strong>{row.name}</strong>
                  <small>/{row.slug}</small>
                  <small>{row.description.slice(0, 140)}</small>
                  {row.parentId && (
                    <small>
                      Parent:{" "}
                      {lookups.collections.find((c) => c.id === row.parentId)
                        ?.name ?? "Archived parent"}
                    </small>
                  )}
                </td>
                <td>
                  {row.usage} {row.usage === 1 ? "article" : "articles"}
                </td>
                <td>{row.position}</td>
                <td>
                  <Status good={!row.archivedAt}>
                    {row.archivedAt ? "Archived" : "Active"}
                  </Status>
                </td>
                <td>
                  <Menu label={`Manage ${row.name}`}>
                    <button
                      onClick={() => {
                        command.clear();
                        setEditing(row);
                      }}
                    >
                      Edit details
                    </button>
                    {kind === "series" && (
                      <button onClick={() => openChapters(row)}>
                        Chapter order
                      </button>
                    )}
                    {kind === "category" &&
                      row.usage > 0 &&
                      shell.permissions.includes("articles.edit-any") && (
                        <button
                          onClick={() => {
                            setTarget("");
                            setConfirmation({
                              action: "reassign",
                              ids: [row.id],
                            });
                          }}
                        >
                          Reassign current articles
                        </button>
                      )}
                    <button
                      onClick={() =>
                        setConfirmation({
                          action: row.archivedAt ? "restore" : "archive",
                          ids: [row.id],
                        })
                      }
                    >
                      {row.archivedAt ? "Restore" : "Archive"}
                    </button>
                    <button
                      onClick={() =>
                        setConfirmation({ action: "delete", ids: [row.id] })
                      }
                    >
                      Delete unused record
                    </button>
                  </Menu>
                </td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination
          total={data.total}
          size={20}
          page={data.query.page}
          href={(page) => pageHref(prefix, resource, data.query, page)}
        />
      </section>
      {editing && (
        <CollectionForm
          kind={kind}
          row={editing === "new" ? null : editing}
          prefix={prefix}
          lookups={lookups}
          command={command}
          onClose={() => setEditing(null)}
        />
      )}
      {confirmation && (
        <Dialog
          title={
            confirmation.action === "merge"
              ? "Merge selected tags?"
              : confirmation.action === "reassign"
                ? "Reassign primary categories?"
                : confirmation.action === "delete"
                  ? "Delete an unused collection?"
                  : "Change collection lifecycle?"
          }
          onClose={() => setConfirmation(null)}
        >
          <div className="a-form">
            <p>
              {confirmation.action === "merge"
                ? "Current article relationships move to the target without duplicate membership. Source tags are archived and retained for revision history."
                : confirmation.action === "reassign"
                  ? "Up to 50 current articles move per operation, with version changes and revisions. Repeat until usage is zero. Historical references remain protected."
                  : confirmation.action === "delete"
                    ? "Deletion is allowed only when there are no current, hierarchical or retained-revision references. Otherwise, archive the record."
                    : "Archiving prevents new selection while preserving existing associations and history."}
            </p>
            {["merge", "reassign"].includes(confirmation.action) && (
              <Field label="Target collection">
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  required
                >
                  <option value="">Choose an active target</option>
                  {lookups.collections
                    .filter(
                      (c) =>
                        c.kind === kind &&
                        !c.archivedAt &&
                        !confirmation.ids.includes(c.id),
                    )
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            {command.error && <p role="alert">{command.error}</p>}
            <button
              className="a-button primary"
              disabled={
                command.busy ||
                (["merge", "reassign"].includes(confirmation.action) && !target)
              }
              onClick={async () => {
                const result = await command.send(
                  "collection-actions",
                  {
                    ...confirmation,
                    kind,
                    ...(target ? { targetId: target } : {}),
                  },
                  "Collection action completed. Historical references remain protected.",
                );
                if (result) {
                  setConfirmation(null);
                  setSelected([]);
                  setTarget("");
                }
              }}
            >
              Confirm action
            </button>
          </div>
        </Dialog>
      )}
      {chapters && (
        <Dialog title="Series chapter order" onClose={() => setChapters(null)}>
          <div className="a-form">
            <p>
              Drag chapters or use the labeled move buttons. Saving is
              transactional and updates affected article versions. Previous/next
              links follow this order.
            </p>
            {!chapters.items.length ? (
              <p>No articles are associated with this series yet.</p>
            ) : (
              <ol className="chapter-list">
                {chapters.items.map((item, index) => (
                  <li
                    key={item.id}
                    draggable
                    onDragStart={() => setDragged(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragged !== null) move(dragged, index);
                      setDragged(null);
                    }}
                  >
                    <GripVertical size={16} aria-hidden="true" />
                    <span>
                      {index + 1}. {item.title}
                    </span>
                    <button
                      className="a-icon"
                      aria-label={`Move ${item.title} up`}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      className="a-icon"
                      aria-label={`Move ${item.title} down`}
                      disabled={index === chapters.items.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {command.error && <p role="alert">{command.error}</p>}
            <button
              className="a-button primary"
              disabled={
                command.busy || !shell.permissions.includes("articles.read-any")
              }
              onClick={async () => {
                if (
                  await command.send(
                    "collection-actions",
                    {
                      action: "order",
                      kind: "series",
                      ids: [chapters.seriesId],
                      order: chapters.items.map((i) => i.id),
                    },
                    "Chapter order saved; affected drafts have new versions.",
                  )
                )
                  setChapters(null);
              }}
            >
              Save chapter order
            </button>
          </div>
        </Dialog>
      )}
    </AdminShell>
  );
}
function CollectionForm({
  kind,
  row,
  prefix,
  lookups,
  command,
  onClose,
}: {
  kind: CollectionKind;
  row: CollectionRow | null;
  prefix: string;
  lookups: Lookups;
  command: ReturnType<typeof useEditorialCommand>;
  onClose: () => void;
}) {
  const [slug, setSlug] = useState(row?.slug ?? "");
  const [manualSlug, setManualSlug] = useState(Boolean(row));
  const [image, setImage] = useState<string | null>(
    row?.featuredImageId ?? null,
  );
  const [picker, setPicker] = useState(false);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = {
      kind,
      name: String(form.get("name")),
      slug,
      description: String(form.get("description") ?? ""),
      introduction: String(form.get("introduction") ?? ""),
      seoTitle: String(form.get("seoTitle") ?? ""),
      seoDescription: String(form.get("seoDescription") ?? ""),
      parentId: String(form.get("parentId") ?? "") || null,
      featuredImageId: image,
      position: Number(form.get("position") ?? 0),
      discoverable: form.get("discoverable") === "on",
    };
    if (
      await command.send(
        "collection-save",
        { id: row?.id ?? null, data },
        "Collection saved privately.",
      )
    )
      onClose();
  }
  return (
    <Dialog
      title={`${row ? "Edit" : "Create"} ${labels[kind].singular.toLowerCase()}`}
      onClose={onClose}
    >
      <form className="a-form" onSubmit={submit}>
        <Field label="Name">
          <input
            name="name"
            defaultValue={row?.name}
            minLength={2}
            maxLength={120}
            required
            onChange={(e) => {
              if (!manualSlug) setSlug(slugify(e.target.value));
            }}
          />
        </Field>
        <Field label="Slug">
          <input
            value={slug}
            onChange={(e) => {
              setManualSlug(true);
              setSlug(e.target.value);
            }}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={140}
            required
          />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            defaultValue={row?.description}
            rows={3}
            maxLength={3000}
          />
        </Field>
        {kind === "series" && (
          <Field label="Introduction">
            <textarea
              name="introduction"
              defaultValue={row?.introduction}
              rows={5}
              maxLength={10000}
            />
          </Field>
        )}
        {["category", "topic"].includes(kind) && (
          <Field label="Parent">
            <select name="parentId" defaultValue={row?.parentId ?? ""}>
              <option value="">No parent</option>
              {lookups.collections
                .filter(
                  (c) => c.kind === kind && c.id !== row?.id && !c.archivedAt,
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {kind !== "tag" && (
          <>
            <Field label="SEO title">
              <input
                name="seoTitle"
                defaultValue={row?.seoTitle}
                maxLength={240}
              />
            </Field>
            <Field label="SEO description">
              <textarea
                name="seoDescription"
                defaultValue={row?.seoDescription}
                rows={3}
                maxLength={1000}
              />
            </Field>
            <Field label="Display order">
              <input
                type="number"
                name="position"
                defaultValue={row?.position ?? 0}
                min={0}
                max={10000}
              />
            </Field>
            <div className="a-field">
              <span>Featured image</span>
              {image && (
                <Image
                  unoptimized
                  src={
                    prefix + `/api/editorial/media/${image}/file?variant=thumb`
                  }
                  width={160}
                  height={100}
                  alt="Selected collection image"
                />
              )}
              <button
                className="a-button"
                type="button"
                onClick={() => setPicker(true)}
              >
                <ImagePlus size={15} /> Choose image
              </button>
              {image && (
                <button
                  type="button"
                  className="a-text-button"
                  onClick={() => setImage(null)}
                >
                  Remove image
                </button>
              )}
            </div>
            <label className="editorial-check">
              <input
                type="checkbox"
                name="discoverable"
                defaultChecked={row?.discoverable}
              />{" "}
              Intended future discovery visibility
            </label>
            <p className="a-muted">
              This preference does not create a public page or publish any
              article.
            </p>
          </>
        )}
        {command.error && <p role="alert">{command.error}</p>}
        <button className="a-button primary" disabled={command.busy}>
          Save {labels[kind].singular.toLowerCase()}
        </button>
      </form>
      {picker && (
        <MediaPicker
          prefix={prefix}
          onClose={() => setPicker(false)}
          onSelect={(asset) => {
            setImage(asset.id);
            setPicker(false);
          }}
        />
      )}
    </Dialog>
  );
}
