"use client";
import { useState } from "react";
import { Plus, FileText, ArrowUpRight } from "lucide-react";
import { AdminShell } from "../admin/shell";
import {
  Dialog,
  EmptyState,
  Menu,
  PageHeader,
  Pagination,
  Status,
  Table,
} from "../admin/primitives";
import { useEditorialCommand } from "./commands";
import { EditorialFeedback, date, pageHref } from "./shared";
import type { ShellProps, ArticleList, Lookups } from "./types";
import { DraftSearch } from "./draft-search";
import { BulkWorkflow } from "./bulk-workflow";
export function ArticleDirectory({
  shell,
  name,
  prefix,
  authPath,
  data,
  lookups,
}: { data: ArticleList; lookups: Lookups } & ShellProps) {
  const command = useEditorialCommand(prefix);
  const can = (p: string) => shell.permissions.includes(p);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<{
    action: string;
    ids: string[];
  } | null>(null);
  const selectedRows = data.rows.filter((r) => selected.includes(r.id));
  async function action() {
    if (!confirm) return;
    const versions = Object.fromEntries(
      data.rows
        .filter((r) => confirm.ids.includes(r.id))
        .map((r) => [r.id, r.version]),
    );
    const result = await command.send(
      "article-actions",
      { action: confirm.action, ids: confirm.ids, versions },
      confirm.action === "delete"
        ? "Moved to retained trash. Revisions and referenced images remain protected."
        : "Draft action completed.",
    );
    if (result) {
      setConfirm(null);
      setSelected([]);
      if (confirm.action === "duplicate" && result.id)
        window.location.assign(prefix + "/articles/" + result.id);
    }
  }
  const allow = (action: string, row: ArticleList["rows"][number]) =>
    action === "delete"
      ? can("articles.delete") && Boolean(row.archivedAt)
      : action === "duplicate"
        ? can("articles.create")
        : (row.createdBy === shell.profile.id
            ? can("articles.archive-own")
            : can("articles.archive-any")) &&
          (!row.deletedAt || can("articles.delete"));
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <EditorialFeedback command={command} />
      <PageHeader
        eyebrow="Content / Articles"
        title="Original stories start here."
        description="A private workspace for drafts, research and considered football journalism."
      >
        {can("articles.create") && (
          <a className="a-button primary" href={prefix + "/articles/new"}>
            <Plus size={16} /> New article
          </a>
        )}
      </PageHeader>
      <div className="editorial-private-note">
        <FileText size={16} /> Only authorized staff can view these drafts and
        previews.
      </div>
      <form className="a-filters" method="get" action={prefix + "/articles"}>
        <DraftSearch prefix={prefix} initial={data.query.q} />
        <label>
          <span className="sr-only">Category filter</span>
          <select name="category" defaultValue={data.query.category}>
            <option value="">All categories</option>
            {lookups.collections
              .filter((c) => c.kind === "category")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Author filter</span>
          <select name="author" defaultValue={data.query.author}>
            <option value="">All authors</option>
            {lookups.authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Tag filter</span>
          <select name="tag" defaultValue={data.query.tag}>
            <option value="">All tags</option>
            {lookups.collections
              .filter((c) => c.kind === "tag")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Draft status</span>
          <select name="status" defaultValue={data.query.status}>
            <option value="draft">Working drafts</option>
            {[
              "submitted",
              "reviewing",
              "changes-requested",
              "approved",
              "scheduled",
              "published",
              "unpublished",
            ].map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
            <option value="archived">Archived</option>
            {can("articles.delete") && (
              <option value="trash">Retained trash</option>
            )}
            <option value="all">All allowed</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Sort articles</span>
          <select name="sort" defaultValue={data.query.sort}>
            <option value="updated">Recently updated</option>
            <option value="oldest">Oldest update</option>
            <option value="title">Title A–Z</option>
            <option value="created">Newest created</option>
          </select>
        </label>
        <label className="compact-date">
          From (UTC)
          <input type="date" name="from" defaultValue={data.query.from} />
        </label>
        <label className="compact-date">
          To (UTC)
          <input type="date" name="to" defaultValue={data.query.to} />
        </label>
        <label>
          <span className="sr-only">Public availability</span>
          <select name="availability" defaultValue={data.query.availability}>
            {["all", "published", "unpublished", "never-published"].map(
              (state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ),
            )}
          </select>
        </label>
        <label className="compact-date">
          Deadline from (UTC)
          <input
            type="date"
            name="deadlineFrom"
            defaultValue={data.query.deadlineFrom}
          />
        </label>
        <label className="compact-date">
          Deadline to (UTC)
          <input
            type="date"
            name="deadlineTo"
            defaultValue={data.query.deadlineTo}
          />
        </label>
        <label>
          Assigned staff ID
          <input
            name="staff"
            defaultValue={data.query.staff}
            placeholder="Staff UUID"
          />
        </label>
        <button className="a-button">Apply</button>
        <a className="a-text-button" href={prefix + "/articles"}>
          Reset
        </a>
      </form>
      {selected.length > 0 && (
        <div
          className="editorial-bulk"
          role="region"
          aria-label="Selected draft actions"
        >
          <strong>{selected.length} selected</strong>
          <BulkWorkflow
            prefix={prefix}
            rows={selectedRows}
            permissions={shell.permissions}
          />
          {["archive", "restore", "delete"].map((action) => (
            <button
              className="a-button"
              key={action}
              disabled={
                command.busy ||
                !selectedRows.length ||
                selectedRows.some((r) => !allow(action, r))
              }
              onClick={() => setConfirm({ action, ids: selected })}
            >
              {action === "delete"
                ? "Move to trash"
                : action[0].toUpperCase() + action.slice(1)}
            </button>
          ))}
          <button className="a-text-button" onClick={() => setSelected([])}>
            Clear selection
          </button>
        </div>
      )}
      <section className="a-panel directory-panel">
        {!data.rows.length ? (
          <EmptyState title="A clear page, ready for your perspective.">
            No drafts match these filters. Create an article or adjust your
            search; no demonstration content has been added.
          </EmptyState>
        ) : (
          <Table
            caption="Private article drafts"
            headings={[
              "Select",
              "Article",
              "Category & authors",
              "Status",
              "Updated (UTC)",
              "Actions",
            ]}
          >
            {data.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${row.title}`}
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
                  <a
                    className="person-name"
                    href={prefix + "/articles/" + row.id}
                  >
                    {row.title}
                  </a>
                  <small>
                    {row.wordCount} words · Version {row.version}
                  </small>
                </td>
                <td>
                  <span className="role-chip">{row.categoryName}</span>
                  <small>
                    {row.authors.length
                      ? row.authors.join(", ")
                      : "Attribution not added"}
                  </small>
                </td>
                <td>
                  <Status>
                    {row.deletedAt
                      ? "Retained trash"
                      : row.archivedAt
                        ? "Archived"
                        : row.workflowState}
                  </Status>
                  <small>{row.publicAvailability}</small>
                  {row.publicationDate && (
                    <small>Published {date(row.publicationDate)}</small>
                  )}
                  <small>{row.assignedWriter ?? "No writer assigned"}</small>
                  {row.deadline && <small>Deadline {date(row.deadline)}</small>}
                </td>
                <td>{date(row.updatedAt)}</td>
                <td>
                  <Menu label={`Article actions for ${row.title}`}>
                    <a href={prefix + "/articles/" + row.id}>
                      {row.canEdit ? "Edit draft" : "View draft"}
                    </a>
                    <a href={prefix + `/articles/${row.id}/preview`}>
                      Private preview <ArrowUpRight size={14} />
                    </a>
                    {[
                      "duplicate",
                      row.archivedAt ? "restore" : "archive",
                      ...(row.archivedAt ? ["delete"] : []),
                    ].map(
                      (action) =>
                        allow(action, row) && (
                          <button
                            key={action}
                            onClick={() =>
                              setConfirm({ action, ids: [row.id] })
                            }
                          >
                            {action === "duplicate"
                              ? "Duplicate as new draft"
                              : action === "delete"
                                ? "Move to retained trash"
                                : action === "restore"
                                  ? "Restore draft"
                                  : "Archive draft"}
                          </button>
                        ),
                    )}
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
          href={(page) => pageHref(prefix, "articles", data.query, page)}
        />
      </section>
      {confirm && (
        <Dialog
          title={
            confirm.action === "duplicate"
              ? "Duplicate as a new private draft?"
              : confirm.action === "delete"
                ? "Move to retained trash?"
                : `${confirm.action === "restore" ? "Restore" : "Archive"} selected drafts?`
          }
          onClose={() => setConfirm(null)}
        >
          <div className="a-form">
            <p>
              {confirm.action === "delete"
                ? "Content, slug reservations, revisions and media references are retained. No permanent article purge is exposed."
                : confirm.action === "duplicate"
                  ? "A new identity and slug will be created. It stays a draft and starts without series placement or a canonical override."
                  : "This checks your permissions and each selected article version. A concurrent change cancels the operation rather than overwriting it."}
            </p>
            {command.error && <p role="alert">{command.error}</p>}
            <div className="dialog-actions">
              <button className="a-button" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                className="a-button primary"
                disabled={command.busy}
                onClick={action}
              >
                Confirm action
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </AdminShell>
  );
}
