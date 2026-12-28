"use client";
import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Plus,
  Users,
  Mail,
  ShieldCheck,
  Check,
  LockKeyhole,
  ArrowRight,
  RefreshCw,
  X,
} from "lucide-react";
import type { WorkspaceData } from "@/server/admin/queries";
import { workspacePath } from "@/lib/admin-navigation";
import { AdminShell } from "./shell";
import {
  Dialog,
  EmptyState,
  Field,
  Menu,
  PageHeader,
  Pagination,
  SearchField,
  Status,
  Table,
} from "./primitives";
import { AccountSettings } from "./account-settings";

export type WorkspaceProps = {
  data: WorkspaceData;
  name: string;
  prefix: string;
  authPath: string;
};
export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
export const timeLabel = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value)) + " UTC";
export function useCommand(prefix: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, transition] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function send(
    endpoint: string,
    body: unknown,
    message = "Changes saved.",
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(workspacePath(prefix, "/api/" + endpoint), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        if (response.status === 401)
          throw new Error("Please sign in again for this security action.");
        if (response.status === 429)
          throw new Error(
            "Too many requests. Wait a minute before trying again.",
          );
        throw new Error(
          "Request could not be completed. Check your permissions and details, then try again.",
        );
      }
      const result = await response.json();
      setNotice(message);
      transition(() => router.refresh());
      return result;
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Request failed. Please try again.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }
  return {
    send,
    busy: busy || pending,
    error,
    notice,
    clear: () => {
      setError("");
      setNotice("");
    },
  };
}
export type Command = ReturnType<typeof useCommand>;
export function Feedback({ command }: { command: Command }) {
  return (
    <>
      {command.error && (
        <div className="a-alert error" role="alert">
          {command.error}
        </div>
      )}
      {command.notice && (
        <div className="a-toast" role="status">
          <Check size={18} />
          {command.notice}
          <button
            className="a-icon"
            aria-label="Dismiss notification"
            onClick={command.clear}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}

export function Workspace(props: WorkspaceProps) {
  const { data, prefix } = props;
  const command = useCommand(prefix);
  const path = (value: string) => workspacePath(prefix, value);
  const can = (value: string) => data.permissions.includes(value);
  const [invite, setInvite] = useState(false);
  const [roleEditor, setRoleEditor] = useState<
    WorkspaceData["roles"][number] | "new" | null
  >(null);
  const [assignment, setAssignment] = useState<
    WorkspaceData["staff"][number] | null
  >(null);
  const [confirmation, setConfirmation] = useState<{
    title: string;
    description: string;
    body: unknown;
  } | null>(null);
  const screen = data.screen;
  const title =
    screen === "staff"
      ? data.detailId
        ? "Staff details"
        : "The people behind the perspective."
      : screen === "invitations"
        ? "Make room for another perspective."
        : screen === "roles"
          ? "Clear responsibilities. Considered access."
          : "A record of what matters.";
  const description =
    screen === "staff"
      ? "Manage your team, access and account security."
      : screen === "invitations"
        ? "Invite trusted contributors. Every invitation is personal and time-limited."
        : screen === "roles"
          ? "Understand every role and give people the access they need."
          : "Review administrative activity. Records are read-only and shown in UTC.";
  const confirm = (title: string, description: string, body: unknown) => {
    command.clear();
    setConfirmation({ title, description, body });
  };
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(data.query))
      if (value && key !== "page") params.set(key, String(value));
    params.set("page", String(page));
    return path("/" + screen) + "?" + params;
  };
  return (
    <AdminShell {...props}>
      <Feedback command={command} />
      {screen === "home" ? (
        <>
          <PageHeader
            eyebrow="Your workspace"
            title="Your workspace, in context."
            description="An independent perspective starts with a considered workspace."
          >
            {can("staff.invite") && can("staff.roles") && (
              <button
                className="a-button primary"
                onClick={() => setInvite(true)}
              >
                <Plus size={17} /> Invite staff
              </button>
            )}
          </PageHeader>
          <div className="welcome-line">
            <span className="a-live-dot" /> Welcome back,{" "}
            {data.profile.name.split(" ")[0]}. Your account is protected with
            two-step verification.
          </div>
          {data.stats.length > 0 && (
            <section className="stat-grid" aria-label="Workspace statistics">
              {data.stats.map((stat, index) => {
                const Icon = index === 2 ? Mail : Users;
                return (
                  <a
                    className="stat-card"
                    href={path(stat.path)}
                    key={stat.label}
                  >
                    <div>
                      <span>{stat.label}</span>
                      <Icon size={18} />
                    </div>
                    <strong>{stat.value}</strong>
                    <span>
                      View details <ArrowUpRight size={14} />
                    </span>
                  </a>
                );
              })}
            </section>
          )}
          <div className="overview-grid">
            <section className="a-panel">
              <div className="section-heading">
                <div>
                  <h2>
                    {can("audit.read") ? "Recent activity" : "Your access"}
                  </h2>
                  <p>
                    {can("audit.read")
                      ? "The latest actions across your workspace."
                      : "Your current responsibilities and permissions."}
                  </p>
                </div>
                {can("audit.read") && (
                  <a href={path("/audit")}>
                    View all <ArrowUpRight size={14} />
                  </a>
                )}
              </div>
              {can("audit.read") ? (
                <Activity data={data} />
              ) : (
                <div className="access-summary">
                  <p className="role-line">{data.profile.roles.join(" · ")}</p>
                  <p>
                    You have {data.permissions.length} permissions.
                    Administrative team information is available only to
                    authorized staff.
                  </p>
                  <div className="permission-chips">
                    {data.permissions.map((p) => (
                      <span key={p}>
                        {data.permissionCatalog.find((item) => item.id === p)
                          ?.description ?? p}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
            <section className="a-panel security-panel">
              <div className="security-symbol">
                <ShieldCheck size={25} />
              </div>
              <p className="a-eyebrow">Account security</p>
              <h2>A stronger starting XI.</h2>
              <p>
                Your verified account and authenticator keep your workspace
                protected.
              </p>
              <ul>
                <li>
                  <Check size={16} /> Email verified
                </li>
                <li>
                  <Check size={16} /> MFA enabled
                </li>
                <li>
                  <LockKeyhole size={16} /> {data.profile.roles.join(" · ")}
                </li>
              </ul>
              <a className="a-button" href={path("/account")}>
                Review account security <ArrowRight size={16} />
              </a>
            </section>
          </div>
          <section className="next-step">
            <div>
              <p className="a-eyebrow">Built with intention</p>
              <h2>A foundation for original football journalism.</h2>
              <p>
                Editorial publishing and football management arrive in later
                phases. Your identity and administration tools are ready here.
              </p>
            </div>
            <span className="next-step-mark" aria-hidden="true">
              01 / 02 / <strong>03</strong>
            </span>
          </section>
        </>
      ) : screen === "account" ? (
        <AccountSettings {...props} command={command} />
      ) : (
        <>
          <PageHeader
            eyebrow="Administration"
            title={title}
            description={description}
          >
            {screen === "staff" && can("staff.invite") && (
              <button
                className="a-button primary"
                onClick={() => setInvite(true)}
              >
                <Plus size={17} /> Invite staff
              </button>
            )}
            {screen === "invitations" && can("staff.roles") && (
              <button
                className="a-button primary"
                onClick={() => setInvite(true)}
              >
                <Plus size={17} /> Create invitation
              </button>
            )}
            {screen === "roles" && (
              <button
                className="a-button primary"
                onClick={() => setRoleEditor("new")}
              >
                <Plus size={17} /> Create custom role
              </button>
            )}
          </PageHeader>
          {screen !== "roles" && !data.detailId && (
            <form
              className="a-filters"
              method="get"
              action={path("/" + screen)}
            >
              <SearchField
                value={data.query.q}
                placeholder={
                  screen === "staff"
                    ? "Search name or email"
                    : screen === "audit"
                      ? "Search event or person"
                      : "Search email"
                }
              />
              {screen === "staff" && (
                <>
                  <label>
                    <span className="sr-only">Role</span>
                    <select name="role" defaultValue={data.query.role}>
                      <option value="">All roles</option>
                      {data.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Account status</span>
                    <select name="status" defaultValue={data.query.status}>
                      <option value="all">All statuses</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="unverified">Unverified</option>
                    </select>
                  </label>
                </>
              )}
              {screen === "invitations" && (
                <label>
                  <span className="sr-only">Invitation status</span>
                  <select name="status" defaultValue={data.query.status}>
                    {["all", "pending", "accepted", "expired", "revoked"].map(
                      (v) => (
                        <option key={v} value={v}>
                          {v === "all"
                            ? "All statuses"
                            : v[0].toUpperCase() + v.slice(1)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              )}
              {screen !== "audit" && (
                <label>
                  <span className="sr-only">Sort</span>
                  <select name="sort" defaultValue={data.query.sort}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    {screen === "staff" && (
                      <option value="name">Name A–Z</option>
                    )}
                    <option value="email">Email A–Z</option>
                  </select>
                </label>
              )}
              {screen === "audit" && (
                <>
                  <Field label="Event type">
                    <input
                      name="event"
                      defaultValue={data.query.event}
                      placeholder="e.g. invitation.created"
                      maxLength={80}
                    />
                  </Field>
                  <Field label="From (UTC)">
                    <input
                      type="date"
                      name="from"
                      defaultValue={data.query.from}
                    />
                  </Field>
                  <Field label="To (UTC)">
                    <input type="date" name="to" defaultValue={data.query.to} />
                  </Field>
                </>
              )}
              <button className="a-button" type="submit">
                Apply
              </button>
              <a className="a-text-button" href={path("/" + screen)}>
                Reset
              </a>
            </form>
          )}
          {screen === "staff" && (
            <section className="a-panel directory-panel">
              {data.detailId && (
                <a className="detail-back" href={path("/staff")}>
                  ← All staff
                </a>
              )}
              {!data.staff.length ? (
                <EmptyState title="No staff found">
                  Try a different search or filter.
                </EmptyState>
              ) : (
                <Table
                  caption="Staff directory"
                  headings={[
                    "Staff member",
                    "Role",
                    "Status",
                    "Security",
                    "Joined",
                    "Actions",
                  ]}
                >
                  {data.staff.map((person) => (
                    <tr key={person.id}>
                      <td>
                        <a
                          className="person-name"
                          href={path("/staff/" + person.id)}
                        >
                          {person.name}
                        </a>
                        <small>{person.email}</small>
                        {data.detailId && (
                          <small>Updated {timeLabel(person.updatedAt)}</small>
                        )}
                      </td>
                      <td>
                        {person.roles.map((r) => (
                          <span className="role-chip" key={r.id}>
                            {r.name}
                          </span>
                        ))}
                      </td>
                      <td>
                        <Status good={person.status === "Active"}>
                          {person.status}
                        </Status>
                      </td>
                      <td>
                        <span className="security-line">
                          <ShieldCheck size={14} />
                          {person.mfa ? "MFA enabled" : "MFA pending"}
                        </span>
                        <small>
                          {person.verified
                            ? "Verified email"
                            : "Verification pending"}
                        </small>
                      </td>
                      <td>{dateLabel(person.createdAt)}</td>
                      <td>
                        <Menu label={`Actions for ${person.name}`}>
                          <a href={path("/staff/" + person.id)}>View details</a>
                          {(!person.roles.some((r) => r.id === "owner") ||
                            can("owners.manage")) && (
                            <>
                              <button
                                onClick={() => {
                                  command.clear();
                                  setAssignment(person);
                                }}
                              >
                                Assign roles
                              </button>
                              {can("staff.suspend") && (
                                <button
                                  onClick={() =>
                                    confirm(
                                      person.status === "Suspended"
                                        ? "Reactivate account?"
                                        : "Suspend account?",
                                      `${person.name} ${person.status === "Suspended" ? "will be able to sign in again" : "will lose access immediately"}. Existing sessions will be revoked.`,
                                      {
                                        action: "suspend",
                                        userId: person.id,
                                        suspended:
                                          person.status !== "Suspended",
                                      },
                                    )
                                  }
                                >
                                  {person.status === "Suspended"
                                    ? "Reactivate account"
                                    : "Suspend account"}
                                </button>
                              )}
                              {can("staff.revoke") && (
                                <button
                                  onClick={() =>
                                    confirm(
                                      "Revoke all sessions?",
                                      `${person.name} will need to sign in and verify MFA again on every device.`,
                                      { action: "revoke", userId: person.id },
                                    )
                                  }
                                >
                                  Revoke sessions
                                </button>
                              )}
                            </>
                          )}
                        </Menu>
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
              {!data.detailId && (
                <Pagination
                  total={data.total}
                  size={data.pageSize}
                  page={data.query.page}
                  href={pageHref}
                />
              )}
            </section>
          )}
          {screen === "invitations" && (
            <section className="a-panel directory-panel">
              {!data.invitations.length ? (
                <EmptyState title="No invitations found">
                  Invite a contributor or change your filters to review previous
                  invitations.
                </EmptyState>
              ) : (
                <Table
                  caption="Staff invitations"
                  headings={[
                    "Email",
                    "Roles",
                    "Status",
                    "Expires (UTC)",
                    "Actions",
                  ]}
                >
                  {data.invitations.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.email}</strong>
                        <small>Created {dateLabel(item.createdAt)}</small>
                      </td>
                      <td>
                        {item.roles.map((id) => (
                          <span className="role-chip" key={id}>
                            {data.roles.find((r) => r.id === id)?.name ??
                              "Custom role"}
                          </span>
                        ))}
                      </td>
                      <td>
                        <Status good={item.status === "accepted"}>
                          {item.status}
                        </Status>
                      </td>
                      <td>{timeLabel(item.expiresAt)}</td>
                      <td>
                        {["pending", "expired"].includes(item.status) &&
                        can("staff.roles") ? (
                          <Menu label={`Actions for ${item.email}`}>
                            <button
                              onClick={() =>
                                confirm(
                                  "Send a replacement invitation?",
                                  "A new link valid for 48 hours will be emailed. The previous link will stop working immediately.",
                                  {
                                    action: "invitation",
                                    id: item.id,
                                    operation: "resend",
                                  },
                                )
                              }
                            >
                              Resend invitation
                            </button>
                            <button
                              onClick={() =>
                                confirm(
                                  "Revoke invitation?",
                                  "This invitation will no longer allow account creation.",
                                  {
                                    action: "invitation",
                                    id: item.id,
                                    operation: "revoke",
                                  },
                                )
                              }
                            >
                              Revoke invitation
                            </button>
                          </Menu>
                        ) : (
                          <span className="a-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
              <Pagination
                total={data.total}
                size={data.pageSize}
                page={data.query.page}
                href={pageHref}
              />
            </section>
          )}
          {screen === "roles" && (
            <>
              <p className="a-note">
                <LockKeyhole size={16} /> System roles are protected.
                Custom-role changes revoke affected staff sessions.
              </p>
              <div className="role-grid">
                {data.roles.map((r) => (
                  <section className="a-panel role-card" key={r.id}>
                    <div className="role-card-head">
                      <span className="role-icon">
                        <ShieldCheck size={20} />
                      </span>
                      {r.system ? (
                        <span className="protected-role">
                          <LockKeyhole size={12} /> System role
                        </span>
                      ) : (
                        <Menu label={`Actions for ${r.name}`}>
                          <button onClick={() => setRoleEditor(r)}>
                            Edit role
                          </button>
                          <button
                            disabled={r.assignments > 0}
                            onClick={() =>
                              confirm(
                                "Delete custom role?",
                                "Only unassigned custom roles can be deleted. This cannot be undone.",
                                { action: "delete-role", id: r.id },
                              )
                            }
                          >
                            Delete role
                          </button>
                        </Menu>
                      )}
                    </div>
                    <h2>{r.name}</h2>
                    <p>
                      {r.description ||
                        "A focused set of responsibilities for this workspace."}
                    </p>
                    <div className="role-card-meta">
                      <span>{r.assignments} staff assigned</span>
                      <span>{r.permissions.length} permissions</span>
                    </div>
                    <details className="permission-details">
                      <summary>View permissions</summary>
                      <PermissionList data={data} ids={r.permissions} />
                    </details>
                    <a
                      href={
                        path("/staff") + "?role=" + encodeURIComponent(r.id)
                      }
                    >
                      View assignments <ArrowUpRight size={14} />
                    </a>
                  </section>
                ))}
              </div>
            </>
          )}
          {screen === "audit" && (
            <section className="a-panel directory-panel">
              <Activity data={data} detailed />
              <Pagination
                total={data.total}
                size={data.pageSize}
                page={data.query.page}
                href={pageHref}
              />
            </section>
          )}
        </>
      )}
      {invite && (
        <InvitationDialog
          roles={data.assignableRoles}
          command={command}
          onClose={() => setInvite(false)}
        />
      )}
      {roleEditor && (
        <RoleDialog
          data={data}
          role={roleEditor}
          command={command}
          onClose={() => setRoleEditor(null)}
        />
      )}
      {assignment && (
        <Dialog
          title={`Assign roles · ${assignment.name}`}
          onClose={() => setAssignment(null)}
        >
          <form
            className="a-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const roles = new FormData(e.currentTarget).getAll("roles");
              if (
                await command.send(
                  "staff",
                  { action: "roles", userId: assignment.id, roles },
                  "Roles updated. Existing sessions were revoked.",
                )
              )
                setAssignment(null);
            }}
          >
            <p>
              Choose the exact roles for this staff member. This revokes all of
              their sessions, including your own if you are editing yourself.
            </p>
            <fieldset className="checkbox-list">
              <legend>Assigned roles</legend>
              {data.assignableRoles.map((r) => (
                <label key={r.id}>
                  <input
                    type="checkbox"
                    name="roles"
                    value={r.id}
                    defaultChecked={assignment.roles.some(
                      (item) => item.id === r.id,
                    )}
                  />
                  <span>{r.name}</span>
                </label>
              ))}
            </fieldset>
            {command.error && <p role="alert">{command.error}</p>}
            <button className="a-button primary" disabled={command.busy}>
              Confirm role assignment
            </button>
          </form>
        </Dialog>
      )}
      {confirmation && (
        <Dialog
          title={confirmation.title}
          onClose={() => setConfirmation(null)}
        >
          <div className="a-form">
            <p>{confirmation.description}</p>
            {command.error && <p role="alert">{command.error}</p>}
            <div className="dialog-actions">
              <button
                className="a-button"
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </button>
              <button
                className="a-button primary"
                disabled={command.busy}
                onClick={async () => {
                  if (
                    await command.send(
                      "staff",
                      confirmation.body,
                      "Action completed.",
                    )
                  )
                    setConfirmation(null);
                }}
              >
                {command.busy ? "Working…" : "Confirm action"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </AdminShell>
  );
}

function Activity({
  data,
  detailed = false,
}: {
  data: WorkspaceData;
  detailed?: boolean;
}) {
  if (!data.activity.length)
    return (
      <EmptyState title="No activity to show">
        Administrative events appear here as they happen. Try a different filter
        if one is active.
      </EmptyState>
    );
  if (!detailed)
    return (
      <ol className="activity-list">
        {data.activity.map((item) => (
          <li key={item.id}>
            <span className="activity-icon">
              <RefreshCw size={15} />
            </span>
            <div>
              <strong>
                {item.event.replaceAll(".", " · ").replaceAll("_", " ")}
              </strong>
              <span>
                {item.actor}
                {item.subject !== "—" && item.subject !== item.actor
                  ? ` → ${item.subject}`
                  : ""}
              </span>
            </div>
            <time dateTime={item.createdAt}>{timeLabel(item.createdAt)}</time>
          </li>
        ))}
      </ol>
    );
  return (
    <Table
      caption="Administrative audit records"
      headings={["Time (UTC)", "Event", "Actor", "Target", "Metadata"]}
    >
      {data.activity.map((item) => (
        <tr key={item.id}>
          <td>
            <time dateTime={item.createdAt}>{timeLabel(item.createdAt)}</time>
          </td>
          <td>
            <code>{item.event}</code>
          </td>
          <td>{item.actor}</td>
          <td>{item.subject}</td>
          <td>
            {Object.keys(item.metadata).length
              ? JSON.stringify(item.metadata)
              : "—"}
          </td>
        </tr>
      ))}
    </Table>
  );
}
function PermissionList({ data, ids }: { data: WorkspaceData; ids: string[] }) {
  return (
    <div className="permission-domain-list">
      {[...new Set(ids.map((id) => id.split(".")[0]))].map((domain) => (
        <section key={domain}>
          <h3>{domain}</h3>
          <ul>
            {ids
              .filter((id) => id.startsWith(domain + "."))
              .map((id) => (
                <li key={id}>
                  {data.permissionCatalog.find((p) => p.id === id)
                    ?.description ?? id}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
function InvitationDialog({
  roles,
  command,
  onClose,
}: {
  roles: WorkspaceData["roles"];
  command: Command;
  onClose: () => void;
}) {
  return (
    <Dialog title="Invite a staff member" onClose={onClose}>
      <form
        className="a-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          if (
            await command.send(
              "staff",
              {
                action: "invite",
                email: form.get("email"),
                roles: form.getAll("roles"),
              },
              "Invitation created. Check local Mailpit for delivery.",
            )
          )
            onClose();
        }}
      >
        <p>
          The recipient gets a personal link valid for 48 hours. All staff must
          verify their email and enroll MFA.
        </p>
        <Field label="Staff email">
          <input
            type="email"
            name="email"
            maxLength={254}
            required
            autoComplete="off"
          />
        </Field>
        <fieldset className="checkbox-list">
          <legend>Roles</legend>
          {roles.map((r) => (
            <label key={r.id}>
              <input type="checkbox" name="roles" value={r.id} />
              <span>{r.name}</span>
            </label>
          ))}
        </fieldset>
        {command.error && <p role="alert">{command.error}</p>}
        <button className="a-button primary" disabled={command.busy}>
          {command.busy ? "Sending…" : "Send invitation"}
        </button>
      </form>
    </Dialog>
  );
}
function RoleDialog({
  data,
  role,
  command,
  onClose,
}: {
  data: WorkspaceData;
  role: WorkspaceData["roles"][number] | "new";
  command: Command;
  onClose: () => void;
}) {
  const existing = role === "new" ? null : role;
  const grants = data.permissionCatalog.filter((p) =>
    data.permissions.includes(p.id),
  );
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      action: existing ? "update-role" : "create-role",
      ...(existing ? { id: existing.id } : {}),
      name: form.get("name"),
      description: form.get("description"),
      permissions: form.getAll("permissions"),
    };
    if (await command.send("staff", body, "Custom role saved.")) onClose();
  }
  return (
    <Dialog
      title={existing ? "Edit custom role" : "Create custom role"}
      onClose={onClose}
    >
      <form className="a-form" onSubmit={submit}>
        <Field label="Role name">
          <input
            name="name"
            required
            minLength={2}
            maxLength={64}
            defaultValue={existing?.name}
          />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            maxLength={240}
            rows={2}
            defaultValue={existing?.description}
          />
        </Field>
        <fieldset className="checkbox-list permission-checkboxes">
          <legend>Permissions</legend>
          {[...new Set(grants.map((p) => p.id.split(".")[0]))].map((domain) => (
            <div key={domain}>
              <h3>{domain}</h3>
              {grants
                .filter((p) => p.id.startsWith(domain + "."))
                .map((p) => (
                  <label key={p.id}>
                    <input
                      type="checkbox"
                      name="permissions"
                      value={p.id}
                      defaultChecked={existing?.permissions.includes(p.id)}
                    />
                    <span>
                      {p.description}
                      <small>{p.id}</small>
                    </span>
                  </label>
                ))}
            </div>
          ))}
        </fieldset>
        <p className="a-muted">
          Only permissions you hold can be assigned. Custom roles always require
          MFA. Editorial permissions take effect when those future modules are
          implemented.
        </p>
        {command.error && <p role="alert">{command.error}</p>}
        <button className="a-button primary" disabled={command.busy}>
          Save custom role
        </button>
      </form>
    </Dialog>
  );
}
