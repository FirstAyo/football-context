"use client";
import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "../admin/shell";
import {
  PageHeader,
  Field,
  EmptyState,
  Pagination,
  Table,
  Status,
  Dialog,
  SearchField,
} from "../admin/primitives";
import type { workflowWorkspace } from "@/server/editorial/workspace";
import type { ShellProps } from "./types";
import { pageHref } from "./shared";
import { PublishingPanel } from "./publishing-panel";
import { workflowStates } from "@/lib/editorial/workflow";
type Data = Awaited<ReturnType<typeof workflowWorkspace>>;
const titles = {
  review: "Review queue",
  tasks: "Editorial assignments",
  calendar: "Editorial calendar",
  jobs: "Publishing operations",
  notifications: "Your notifications",
};
export function WorkflowWorkspace({
  data,
  shell,
  name,
  prefix,
  authPath,
}: { data: Data } & ShellProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [articleOpen, setArticleOpen] = useState<{
    id: string;
    version: number;
  } | null>(null);
  const [statusOpen, setStatusOpen] = useState<NonNullable<
    Data["rows"][number]["task"]
  > | null>(null);
  const date = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: data.timeZone,
    }).format(new Date(value));
  const resource = data.screen === "jobs" ? "publishing-jobs" : data.screen;
  async function personal(body: unknown) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(prefix + "/api/workflow/personal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error ?? "Change rejected");
      setNotice("Saved.");
      setStatusOpen(null);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Change failed");
    } finally {
      setBusy(false);
    }
  }
  const filters = (
    <form method="get" className="a-filters workflow-filters">
      <SearchField value={data.query.q} placeholder="Search editorial work" />
      <label>
        <span className="sr-only">Editorial status</span>
        <select name="status" defaultValue={data.query.status}>
          <option value="">All permitted states</option>
          {(data.screen === "review"
            ? ["submitted", "reviewing", "changes-requested", "approved"]
            : data.screen === "jobs"
              ? ["pending", "running", "completed", "cancelled", "failed"]
              : data.screen === "tasks"
                ? [
                    "mine",
                    ...(data.canTeam ? ["team"] : []),
                    "open",
                    "in-progress",
                    "completed",
                    "cancelled",
                  ]
                : data.screen === "calendar"
                  ? [...workflowStates]
                  : []
          ).map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </label>
      {data.screen !== "jobs" && (
        <>
          <label>
            <span className="sr-only">Editorial category</span>
            <select name="category" defaultValue={data.query.category}>
              <option value="">All categories</option>
              {data.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Editorial author</span>
            <select name="author" defaultValue={data.query.author}>
              <option value="">All authors</option>
              {data.authors.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          {data.staff.length > 0 && (
            <label>
              <span className="sr-only">Assigned staff filter</span>
              <select name="staff" defaultValue={data.query.staff}>
                <option value="">All assigned staff</option>
                {data.staff.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      <label>
        <span className="sr-only">Editorial sorting</span>
        <select name="sort" defaultValue={data.query.sort}>
          <option value="updated">Recently updated</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
          <option value="deadline">Deadline</option>
        </select>
      </label>
      {data.screen === "calendar" && (
        <>
          <Field label="Calendar date">
            <input
              type="date"
              name="date"
              defaultValue={
                data.query.date ??
                new Intl.DateTimeFormat("en-CA", {
                  timeZone: data.timeZone,
                }).format(new Date())
              }
            />
          </Field>
          <label>
            <span className="sr-only">Calendar view</span>
            <select name="view" defaultValue={data.query.view}>
              <option value="month">Month</option>
              <option value="agenda">Agenda</option>
            </select>
          </label>
        </>
      )}
      <button className="a-button">Apply filters</button>
    </form>
  );
  const timeZoneForm = (
    <form
      className="time-zone-form"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void personal({
          action: "time-zone",
          timeZone: String(form.get("timeZone")),
        });
      }}
    >
      <Field label="Your editorial IANA time zone">
        <input
          name="timeZone"
          defaultValue={data.timeZone}
          maxLength={100}
          required
          placeholder="America/Vancouver"
        />
      </Field>
      <button className="a-button" disabled={busy}>
        Save time zone
      </button>
      <p>
        Publication dates and deadlines are displayed in {data.timeZone};
        execution is stored in UTC.
      </p>
    </form>
  );
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <PageHeader
        eyebrow="Editorial workspace"
        title={titles[data.screen]}
        description={
          data.screen === "review"
            ? "Review exact submitted revisions, preserve feedback and approve with clear accountability."
            : data.screen === "tasks"
              ? "Internal writing and review responsibilities, separate from public bylines."
              : data.screen === "calendar"
                ? "Publication schedules and internal deadlines, clearly distinguished."
                : data.screen === "jobs"
                  ? "Durable publication jobs, retries and real worker health."
                  : "Private editorial updates addressed to your staff account."
        }
      />
      {error && (
        <p role="alert" className="a-alert error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="a-alert">
          {notice}
        </p>
      )}
      {["calendar", "tasks"].includes(data.screen) && timeZoneForm}
      {data.screen === "notifications" ? (
        <>
          <p>{data.unread} unread notifications</p>
          <button
            className="a-button"
            disabled={busy || !data.unread}
            onClick={() => personal({ action: "read-notification", all: true })}
          >
            Mark all as read
          </button>
          {!data.notices.length ? (
            <EmptyState title="No editorial notifications yet.">
              Assignments and workflow events addressed to you will appear here.
            </EmptyState>
          ) : (
            <ul className="notification-list">
              {data.notices.map((item) => (
                <li key={item.id}>
                  <Status good={item.read}>
                    {item.read ? "Read" : "Unread"}
                  </Status>
                  <div>
                    <strong>{item.kind}</strong>
                    {item.articleId ? (
                      <a href={prefix + "/articles/" + item.articleId}>
                        {item.title}
                      </a>
                    ) : (
                      <p>
                        Access to the related resource is no longer available.
                      </p>
                    )}
                    <small>{date(item.createdAt)}</small>
                  </div>
                  {!item.read && (
                    <button
                      className="a-button"
                      disabled={busy}
                      onClick={() =>
                        personal({ action: "read-notification", id: item.id })
                      }
                    >
                      Mark as read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Pagination
            total={data.total}
            size={20}
            page={data.query.page}
            href={(page) => pageHref(prefix, resource, data.query, page)}
          />
        </>
      ) : (
        <>
          {filters}
          {data.screen === "calendar" ? (
            <EditorialCalendar data={data} prefix={prefix} date={date} />
          ) : data.screen === "jobs" ? (
            <>
              <section className="a-panel worker-status">
                <h2>Worker heartbeat</h2>
                {!data.heartbeat.length ? (
                  <p>No worker has reported a heartbeat yet.</p>
                ) : (
                  data.heartbeat.map((worker) => (
                    <p key={worker.id}>
                      <Status
                        good={
                          !worker.stopping &&
                          new Date(data.checkedAt).getTime() -
                            new Date(worker.lastSeenAt).getTime() <
                            30000
                        }
                      >
                        {worker.stopping
                          ? "Stopped"
                          : new Date(data.checkedAt).getTime() -
                                new Date(worker.lastSeenAt).getTime() <
                              30000
                            ? "Healthy"
                            : "Stale"}
                      </Status>{" "}
                      Last seen {date(worker.lastSeenAt)}
                    </p>
                  ))
                )}
              </section>
              {!data.jobs.length ? (
                <EmptyState title="No publication jobs match these filters.">
                  Schedules are created from a saved article's publishing panel.
                </EmptyState>
              ) : (
                <Table
                  caption="Durable publishing jobs"
                  headings={[
                    "Article",
                    "State",
                    "Scheduled time",
                    "Attempts / result",
                    "Actions",
                  ]}
                >
                  {data.jobs.map((job) => (
                    <tr key={job.id}>
                      <td>
                        <a href={prefix + "/articles/" + job.articleId}>
                          {job.title}
                        </a>
                      </td>
                      <td>
                        <Status good={job.state === "completed"}>
                          {job.state}
                        </Status>
                      </td>
                      <td>
                        {date(job.runAt)}
                        <small>{data.timeZone}</small>
                      </td>
                      <td>
                        {job.attempts} / 5
                        <small>{job.errorCode ?? "No failure reported"}</small>
                      </td>
                      <td>
                        <a
                          className="a-button"
                          href={prefix + "/articles/" + job.articleId}
                        >
                          Inspect / manage job
                        </a>
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
            </>
          ) : !data.rows.length ? (
            <EmptyState
              title={
                data.screen === "review"
                  ? "The review queue is clear."
                  : "No editorial assignments match these filters."
              }
            >
              Assign writing and review responsibilities from the article's
              publishing panel. Only real authorized work is shown.
            </EmptyState>
          ) : (
            <Table
              caption={
                data.screen === "review"
                  ? "Articles in review"
                  : "Editorial assignments"
              }
              headings={[
                "Article / category",
                "Workflow / availability",
                "Assignment",
                "Deadline",
                "Actions",
              ]}
            >
              {data.rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <a href={prefix + "/articles/" + row.id}>{row.title}</a>
                    <small>{row.category}</small>
                    {row.submittedAt && (
                      <small>Submitted {date(row.submittedAt)}</small>
                    )}
                  </td>
                  <td>
                    <Status good={row.state === "approved"}>{row.state}</Status>
                    <small>
                      {row.publishedId
                        ? "Published snapshot remains available"
                        : "Not publicly available"}
                    </small>
                  </td>
                  <td>
                    {row.task ? (
                      <>
                        <span>
                          {row.task.status} · {row.task.priority}
                        </span>
                        <small>
                          {row.task.description || "No extra instructions"}
                        </small>
                        <span>{row.writerName ?? "No writer"}</span>
                      </>
                    ) : (
                      "Not assigned"
                    )}
                  </td>
                  <td>
                    {row.task?.deadline
                      ? date(row.task.deadline)
                      : "No deadline"}
                  </td>
                  <td>
                    <div className="workflow-row-actions">
                      {data.screen === "review" && (
                        <a
                          className="a-button"
                          href={prefix + "/review/" + row.id}
                        >
                          Review submitted revision
                        </a>
                      )}
                      <button
                        className="a-button"
                        onClick={() =>
                          setArticleOpen({
                            id: row.id,
                            version: row.articleVersion,
                          })
                        }
                      >
                        Workflow / assignment
                      </button>
                      {row.task && (
                        <button
                          className="a-button"
                          onClick={() => setStatusOpen(row.task)}
                        >
                          Update task status
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
          {data.screen !== "calendar" && (
            <Pagination
              total={data.total}
              size={20}
              page={data.query.page}
              href={(page) => pageHref(prefix, resource, data.query, page)}
            />
          )}
        </>
      )}
      {articleOpen && (
        <Dialog
          title="Article workflow"
          onClose={() => {
            setArticleOpen(null);
            router.refresh();
          }}
        >
          <PublishingPanel
            prefix={prefix}
            id={articleOpen.id}
            version={articleOpen.version}
            dirty={false}
            busy={false}
            onSave={async () => null}
          />
        </Dialog>
      )}
      {statusOpen && (
        <Dialog
          title="Update editorial task status"
          onClose={() => setStatusOpen(null)}
        >
          <form
            className="a-form"
            onSubmit={(event) => {
              event.preventDefault();
              void personal({
                action: "task-status",
                id: statusOpen.id,
                version: statusOpen.version,
                status: String(new FormData(event.currentTarget).get("status")),
              });
            }}
          >
            <Field label="Task status">
              <select name="status" defaultValue={statusOpen.status}>
                {["open", "in-progress", "completed", "cancelled"].map(
                  (status) => (
                    <option key={status}>{status}</option>
                  ),
                )}
              </select>
            </Field>
            <button className="a-button primary" disabled={busy}>
              Save task status
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Dialog>
      )}
    </AdminShell>
  );
}
function EditorialCalendar({
  data,
  prefix,
  date,
}: {
  data: Data;
  prefix: string;
  date: (value: string) => string;
}) {
  const selected =
    data.query.date ??
    new Intl.DateTimeFormat("en-CA", { timeZone: data.timeZone }).format(
      new Date(),
    );
  const [year, month] = selected.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = new Date(first.getTime() - first.getUTCDay() * 86400000);
  const days = Array.from({ length: 42 }, (_, i) =>
    new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10),
  );
  const entries = data.events.filter(
    (event) => event.date >= days[0] && event.date <= days[41],
  );
  const href = (offset: number) => {
    const next = new Date(Date.UTC(year, month - 1 + offset, 1))
      .toISOString()
      .slice(0, 10);
    return pageHref(prefix, "calendar", { ...data.query, date: next }, 1);
  };
  return (
    <section className="calendar-workspace">
      <div className="calendar-navigation">
        <a className="a-button" href={href(-1)}>
          Previous month
        </a>
        <h2>
          {new Intl.DateTimeFormat("en", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(first)}
        </h2>
        <a className="a-button" href={href(1)}>
          Next month
        </a>
      </div>
      {"truncated" in data && data.truncated && (
        <p role="status">
          Showing up to 500 entries. Refine the filters to see a smaller set.
        </p>
      )}
      {!entries.length && (
        <p className="a-alert">
          No publication schedules or active deadlines in this date range.
        </p>
      )}
      {data.query.view === "agenda" ? (
        <ol className="calendar-agenda">
          {entries
            .sort((a, b) => a.at.localeCompare(b.at))
            .map((event) => (
              <li key={event.kind + event.id}>
                <strong>{event.kind}</strong>
                <time dateTime={event.at}>{date(event.at)}</time>
                <a href={prefix + "/articles/" + event.articleId}>
                  {event.title}
                </a>
                <span>{event.status}</span>
                <a
                  className="a-text-button"
                  href={prefix + "/articles/" + event.articleId}
                >
                  {event.kind === "Publication"
                    ? "Manage schedule"
                    : "Manage assignment"}
                </a>
              </li>
            ))}
        </ol>
      ) : (
        <div
          className="calendar-scroll"
          role="region"
          aria-label="Monthly editorial calendar, horizontally scrollable"
          tabIndex={0}
        >
          <table className="calendar-month">
            <caption>
              Publication schedules and editorial deadlines in {data.timeZone}
            </caption>
            <thead>
              <tr>
                {[
                  "Sunday",
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                ].map((day) => (
                  <th scope="col" key={day}>
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }, (_, week) => (
                <tr key={week}>
                  {days.slice(week * 7, week * 7 + 7).map((day) => (
                    <td
                      key={day}
                      data-month={Number(day.slice(5, 7)) === month}
                    >
                      <time dateTime={day}>{Number(day.slice(8))}</time>
                      <ul>
                        {entries
                          .filter((event) => event.date === day)
                          .map((event) => (
                            <li
                              key={event.kind + event.id}
                              data-kind={event.kind}
                            >
                              <strong>{event.kind}</strong>
                              <a href={prefix + "/articles/" + event.articleId}>
                                {event.title}
                              </a>
                              <small>
                                {date(event.at)} · {event.status}
                              </small>
                            </li>
                          ))}
                      </ul>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        Open an article to reschedule or change a deadline with
        keyboard-accessible date/time fields. Publication and deadline entries
        have separate labels; no drag action is required.
      </p>
    </section>
  );
}
