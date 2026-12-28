"use client";
import { useState, type SubmitEvent } from "react";
import Image from "next/image";
import { Plus, ImagePlus } from "lucide-react";
import { AdminShell } from "../admin/shell";
import {
  Dialog,
  Field,
  Menu,
  PageHeader,
  Pagination,
  SearchField,
  Status,
  Table,
  EmptyState,
} from "../admin/primitives";
import { useEditorialCommand } from "./commands";
import { EditorialFeedback, pageHref } from "./shared";
import { MediaPicker } from "./media-picker";
import type { ShellProps, AuthorList, Lookups } from "./types";
import { slugify } from "@/lib/editorial/content";
type AuthorRow = AuthorList["rows"][number];
export function AuthorManager({
  shell,
  name,
  prefix,
  authPath,
  data,
  lookups,
}: { data: AuthorList; lookups: Lookups } & ShellProps) {
  const command = useEditorialCommand(prefix);
  const [editing, setEditing] = useState<AuthorRow | "new" | null>(null);
  const [confirmation, setConfirmation] = useState<{
    id: string;
    action: string;
  } | null>(null);
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <EditorialFeedback command={command} />
      <PageHeader
        eyebrow="Content / Contributors"
        title="The people behind the byline."
        description="Independent author profiles, without exposing private staff identities or requiring a login."
      >
        <button
          className="a-button primary"
          onClick={() => {
            command.clear();
            setEditing("new");
          }}
        >
          <Plus size={16} /> Create author profile
        </button>
      </PageHeader>
      <form className="a-filters" method="get">
        <SearchField value={data.query.q} placeholder="Search authors" />
        <label>
          <span className="sr-only">Author lifecycle</span>
          <select name="status" defaultValue={data.query.status}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All profiles</option>
          </select>
        </label>
        <button className="a-button">Apply</button>
      </form>
      <section className="a-panel directory-panel">
        {!data.rows.length ? (
          <EmptyState title="Every byline begins with a real person.">
            Create profiles for your actual contributors. No biographies or
            professional credentials have been fabricated.
          </EmptyState>
        ) : (
          <Table
            caption="Independent author profiles"
            headings={[
              "Author",
              "Expertise",
              "Article usage",
              "State",
              "Actions",
            ]}
          >
            {data.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.name}</strong>
                  <small>/{row.slug}</small>
                  <small>{row.biography.slice(0, 140)}</small>
                </td>
                <td>{row.expertise.join(", ") || "Not specified"}</td>
                <td>{row.usage}</td>
                <td>
                  <Status good={!row.archivedAt}>
                    {row.archivedAt ? "Archived" : "Active"}
                  </Status>
                </td>
                <td>
                  <Menu label={`Manage author ${row.name}`}>
                    <button
                      onClick={() => {
                        command.clear();
                        setEditing(row);
                      }}
                    >
                      Edit profile
                    </button>
                    <button
                      onClick={() =>
                        setConfirmation({
                          id: row.id,
                          action: row.archivedAt ? "restore" : "archive",
                        })
                      }
                    >
                      {row.archivedAt ? "Restore" : "Archive"}
                    </button>
                    <button
                      onClick={() =>
                        setConfirmation({ id: row.id, action: "delete" })
                      }
                    >
                      Delete unused profile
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
          href={(page) => pageHref(prefix, "authors", data.query, page)}
        />
      </section>
      {editing && (
        <AuthorForm
          row={editing === "new" ? null : editing}
          prefix={prefix}
          lookups={lookups}
          canLinkStaff={shell.permissions.includes("staff.roles")}
          command={command}
          onClose={() => setEditing(null)}
        />
      )}
      {confirmation && (
        <Dialog
          title="Confirm author profile action"
          onClose={() => setConfirmation(null)}
        >
          <div className="a-form">
            <p>
              {confirmation.action === "delete"
                ? "Only profiles unused by articles and retained revisions can be deleted. Archive attributed contributors to preserve their bylines."
                : "Existing attribution remains intact; archived contributors cannot be newly selected."}
            </p>
            {command.error && <p role="alert">{command.error}</p>}
            <button
              className="a-button primary"
              disabled={command.busy}
              onClick={async () => {
                if (
                  await command.send(
                    "author-actions",
                    confirmation,
                    "Author profile action completed.",
                  )
                )
                  setConfirmation(null);
              }}
            >
              Confirm action
            </button>
          </div>
        </Dialog>
      )}
    </AdminShell>
  );
}
function AuthorForm({
  row,
  prefix,
  lookups,
  canLinkStaff,
  command,
  onClose,
}: {
  row: AuthorRow | null;
  prefix: string;
  lookups: Lookups;
  canLinkStaff: boolean;
  command: ReturnType<typeof useEditorialCommand>;
  onClose: () => void;
}) {
  const [slug, setSlug] = useState(row?.slug ?? "");
  const [manualSlug, setManualSlug] = useState(Boolean(row));
  const [image, setImage] = useState(row?.imageId ?? null);
  const [picker, setPicker] = useState(false);
  const [links, setLinks] = useState(row?.links ?? []);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const array = (field: string) =>
      String(form.get(field) ?? "")
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean);
    const data = {
      name: String(form.get("name")),
      slug,
      biography: String(form.get("biography") ?? ""),
      expertise: array("expertise"),
      credentials: array("credentials"),
      links,
      imageId: image,
      staffUserId: canLinkStaff
        ? String(form.get("staffUserId") ?? "") || null
        : (row?.staffUserId ?? null),
    };
    if (
      await command.send(
        "author-save",
        { id: row?.id ?? null, data },
        "Author profile saved. No private staff email is included.",
      )
    )
      onClose();
  }
  return (
    <Dialog
      title={row ? "Edit author profile" : "Create author profile"}
      onClose={onClose}
    >
      <form className="a-form" onSubmit={submit}>
        <Field label="Display name">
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
        <Field label="Author slug">
          <input
            value={slug}
            onChange={(e) => {
              setManualSlug(true);
              setSlug(e.target.value);
            }}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
            maxLength={140}
          />
        </Field>
        <Field label="Biography">
          <textarea
            name="biography"
            defaultValue={row?.biography}
            maxLength={10000}
            rows={5}
          />
        </Field>
        <Field label="Areas of expertise (one per line)">
          <textarea
            name="expertise"
            defaultValue={row?.expertise.join("\n")}
            rows={3}
            maxLength={2400}
          />
        </Field>
        <Field
          label="Professional credentials (one per line)"
          hint="Only include accurate, verified credentials supplied by this contributor."
        >
          <textarea
            name="credentials"
            defaultValue={row?.credentials.join("\n")}
            rows={3}
            maxLength={4800}
          />
        </Field>
        <div className="a-field">
          <span>Profile image</span>
          {image && (
            <Image
              unoptimized
              src={prefix + `/api/editorial/media/${image}/file?variant=thumb`}
              width={120}
              height={120}
              alt="Selected contributor portrait"
            />
          )}
          <button
            type="button"
            className="a-button"
            onClick={() => setPicker(true)}
          >
            <ImagePlus size={15} /> Choose portrait
          </button>
          {image && (
            <button
              type="button"
              className="a-text-button"
              onClick={() => setImage(null)}
            >
              Remove portrait
            </button>
          )}
        </div>
        <fieldset className="editorial-repeat">
          <legend>Public professional links</legend>
          {links.map((link, index) => (
            <div className="repeat-row" key={index}>
              <Field label={`Link ${index + 1} label`}>
                <input
                  value={link.label}
                  onChange={(e) =>
                    setLinks(
                      links.map((l, i) =>
                        i === index ? { ...l, label: e.target.value } : l,
                      ),
                    )
                  }
                  maxLength={80}
                  required
                />
              </Field>
              <Field label={`Link ${index + 1} URL`}>
                <input
                  type="url"
                  value={link.url}
                  onChange={(e) =>
                    setLinks(
                      links.map((l, i) =>
                        i === index ? { ...l, url: e.target.value } : l,
                      ),
                    )
                  }
                  maxLength={2048}
                  required
                />
              </Field>
              <button
                className="a-text-button"
                type="button"
                onClick={() => setLinks(links.filter((_, i) => i !== index))}
              >
                Remove link {index + 1}
              </button>
            </div>
          ))}
          <button
            className="a-button"
            type="button"
            disabled={links.length >= 10}
            onClick={() => setLinks([...links, { label: "", url: "" }])}
          >
            Add professional link
          </button>
        </fieldset>
        {canLinkStaff && (
          <Field
            label="Optional staff association"
            hint="Only names and identifiers are used here. Public author projections exclude this association and staff authentication data."
          >
            <select name="staffUserId" defaultValue={row?.staffUserId ?? ""}>
              <option value="">External contributor / no login</option>
              {lookups.staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {command.error && <p role="alert">{command.error}</p>}
        <button className="a-button primary" disabled={command.busy}>
          Save author profile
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
