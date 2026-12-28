"use client";
import { useEffect, useState } from "react";
import { Dialog, Field, Status } from "../admin/primitives";
import type { workflowDetails } from "@/server/editorial/workflow";
import type { WorkflowAction } from "@/lib/editorial/workflow";
import { AssignmentEditor } from "./assignment-editor";
type Details = Awaited<ReturnType<typeof workflowDetails>>;
const labels: Record<WorkflowAction, string> = {
  submit: "Submit for review",
  withdraw: "Withdraw submission",
  "take-review": "Take review",
  "request-changes": "Request changes",
  approve: "Approve revision",
  publish: "Publish now",
  schedule: "Schedule publication",
  reschedule: "Reschedule publication",
  "cancel-schedule": "Cancel schedule",
  unpublish: "Unpublish article",
  note: "Add private note",
  "retry-job": "Retry failed job",
};
export function PublishingPanel({
  prefix,
  id,
  version,
  dirty,
  busy,
  onSave,
  onReviewLockChange,
}: {
  prefix: string;
  id: string | null;
  version: number | null;
  dirty: boolean;
  busy: boolean;
  onSave: () => Promise<unknown>;
  onReviewLockChange?: (locked: boolean) => void;
}) {
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [data, setData] = useState<Details | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loadedRefresh, setLoadedRefresh] = useState(-1);
  const [action, setAction] = useState<WorkflowAction | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(prefix + "/api/workflow/articles/" + id, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            "Workflow could not be loaded. Check your session or retry.",
          );
        return response.json();
      })
      .then((value) => {
        if (controller.signal.aborted) return;
        setData(value);
        setLoadedRefresh(refresh);
        onReviewLockChange?.(["submitted", "reviewing"].includes(value.state));
        setLoading(false);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(
            failure instanceof Error ? failure.message : "Workflow unavailable",
          );
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [prefix, id, version, refresh, onReviewLockChange]);
  const refreshing = loadedRefresh !== refresh;
  const stale =
    dirty || busy || pending || refreshing || !data || data.articleVersion !== version;
  const date = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: data?.timeZone ?? "UTC",
    }).format(new Date(value));
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !action || stale) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch(prefix + "/api/workflow/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId: id,
          articleVersion: version,
          workflowVersion: data.version,
          action,
          ...(["approve", "request-changes"].includes(action) &&
          data.reviewRevisionId
            ? { revisionId: data.reviewRevisionId }
            : {}),
          note: String(form.get("note") ?? ""),
          correction: String(form.get("correction") ?? ""),
          ...(form.get("jobId") ? { jobId: String(form.get("jobId")) } : {}),
          ...(form.get("localTime")
            ? {
                localTime: String(form.get("localTime")),
                timeZone: String(form.get("timeZone")),
                fold: String(form.get("fold") ?? "reject"),
              }
            : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error ??
            "Workflow change was rejected. Save and reload before retrying.",
        );
      setNotice("Workflow updated securely.");
      setAction(null);
      setRefresh((value) => value + 1);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Action failed");
    } finally {
      setPending(false);
    }
  }
  if (!id)
    return (
      <details open>
        <summary>Publishing</summary>
        <div className="settings-section">
          <p>Save the draft to begin review or publication.</p>
        </div>
      </details>
    );
  return (
    <details open>
      <summary>Publishing & workflow</summary>
      <div className="settings-section">
        {loading ? (
          <p role="status">Loading workflow…</p>
        ) : (
          data && (
            <>
              <div className="publishing-status">
                <Status good={data.availability === "published"}>
                  Working: {data.state}
                </Status>
                <Status good={data.availability === "published"}>
                  Availability: {data.availability}
                </Status>
              </div>
              {refreshing && !error && <p role="status">Refreshing workflow…</p>}
              {data.firstPublishedAt && (
                <p>First published {date(data.firstPublishedAt)}</p>
              )}
              {data.modifiedAt && (
                <p>Published update {date(data.modifiedAt)}</p>
              )}
              {data.approvalId && (
                <p>
                  An immutable revision is approved. New draft edits require
                  fresh approval for that changed content.
                </p>
              )}
              {data.jobs
                .filter((job) => ["pending", "running"].includes(job.state))
                .map((job) => (
                  <p className="schedule-summary" key={job.id}>
                    Scheduled: {date(job.runAt)} ({data.timeZone}). This job is
                    pinned to its approved revision; newer draft edits do not
                    change it.
                  </p>
                ))}
              {dirty && (
                <p className="a-alert">
                  Save your current work before changing workflow or
                  publication.
                </p>
              )}
              <button
                className="a-button"
                disabled={busy || pending}
                onClick={async () => {
                  if (dirty) await onSave();
                  setRefresh((value) => value + 1);
                }}
              >
                Save / refresh workflow
              </button>
              {data.canAssign && (
                <button
                  className="a-button"
                  type="button"
                  disabled={stale}
                  onClick={() => setAssignmentOpen(true)}
                >
                  Manage editorial assignment
                </button>
              )}
              {assignmentOpen && (
                <AssignmentEditor
                  prefix={prefix}
                  articleId={id}
                  task={data.task}
                  staff={data.staff}
                  timeZone={data.timeZone}
                  onClose={() => setAssignmentOpen(false)}
                  onSaved={() => setRefresh((value) => value + 1)}
                />
              )}
              <div className="workflow-actions">
                {data.actions.map((value) => (
                  <button
                    type="button"
                    className={
                      value === "publish" ? "a-button primary" : "a-button"
                    }
                    key={value}
                    disabled={stale}
                    onClick={() => {
                      setAction(value);
                      setError("");
                    }}
                  >
                    {labels[value]}
                  </button>
                ))}
              </div>
              <details>
                <summary>Publication readiness</summary>
                {data.readiness.blockers.length ? (
                  <ul className="readiness-blockers">
                    {data.readiness.blockers.map((value) => (
                      <li key={value}>{value}</li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    No mandatory blockers found for the current working content.
                  </p>
                )}
                <ul>
                  {data.readiness.recommendations.map((value) => (
                    <li key={value}>{value}</li>
                  ))}
                </ul>
                <p>
                  Readiness is checked again on the server for the exact
                  revision. Recommendations are not publication requirements.
                </p>
              </details>
              <details>
                <summary>Workflow history & private notes</summary>
                {!data.history.length ? (
                  <p>No workflow events yet.</p>
                ) : (
                  <ol className="workflow-history">
                    {data.history.map((event) => (
                      <li key={event.id}>
                        <strong>{event.kind}</strong>
                        <small>{date(event.createdAt)}</small>
                        {event.revisionId && (
                          <a
                            href={
                              prefix +
                              `/articles/${id}/preview?revision=${event.revisionId}`
                            }
                          >
                            Open exact revision
                          </a>
                        )}
                        {event.note && (
                          <p className="private-note">{event.note}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </details>
              {data.jobs.length > 0 && (
                <details>
                  <summary>Schedule history</summary>
                  <ul>
                    {data.jobs.map((job) => (
                      <li key={job.id}>
                        <strong>{job.state}</strong> · {date(job.runAt)} ·{" "}
                        {job.attempts} attempts{" "}
                        {job.errorCode && <span>({job.errorCode})</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <p>
                Dates shown in {data.timeZone}. Change your editorial time zone
                in Calendar or My Tasks.
              </p>
            </>
          )
        )}
        {error && (
          <p role="alert" className="a-alert error">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        {action && data && (
          <Dialog
            title={labels[action]}
            onClose={() => {
              if (!pending) setAction(null);
            }}
          >
            <form className="a-form" onSubmit={submit}>
              <p>
                Confirm the saved article version {version} and workflow version{" "}
                {data.version}. This action will not publish unsaved browser
                edits.
              </p>
              {action === "publish" && (
                <p>
                  {data.approvalId
                    ? "Publish the exact approved snapshot."
                    : "Direct publishing creates and publishes an immutable snapshot of this saved revision, using your explicit direct-publishing permission."}
                </p>
              )}
              {["schedule", "reschedule"].includes(action) && (
                <>
                  <Field label="Publication date and time">
                    <input type="datetime-local" name="localTime" required />
                  </Field>
                  <Field label="IANA time zone">
                    <input
                      name="timeZone"
                      defaultValue={data.timeZone}
                      required
                      maxLength={100}
                      placeholder="America/Vancouver"
                    />
                  </Field>
                  <Field label="If the local time occurs twice">
                    <select name="fold" defaultValue="reject">
                      <option value="reject">
                        Ask me to choose if ambiguous
                      </option>
                      <option value="earlier">Earlier occurrence</option>
                      <option value="later">Later occurrence</option>
                    </select>
                  </Field>
                </>
              )}
              {["reschedule", "cancel-schedule", "retry-job"].includes(
                action,
              ) && (
                <Field label="Publishing job">
                  <select name="jobId" required>
                    {data.jobs
                      .filter((job) =>
                        action === "retry-job"
                          ? job.state === "failed"
                          : ["pending", "running"].includes(job.state),
                      )
                      .map((job) => (
                        <option value={job.id} key={job.id}>
                          {job.state} · {date(job.runAt)}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
              {[
                "note",
                "request-changes",
                "approve",
                "withdraw",
                "unpublish",
              ].includes(action) && (
                <Field
                  label={
                    action === "request-changes"
                      ? "Requested changes (private)"
                      : "Editorial note (private)"
                  }
                >
                  <textarea
                    name="note"
                    rows={4}
                    maxLength={4000}
                    required={["note", "request-changes"].includes(action)}
                    minLength={action === "request-changes" ? 3 : undefined}
                  />
                </Field>
              )}
              {["publish", "schedule", "approve"].includes(action) &&
                !data.approvalId && (
                  <Field label="Public correction / update note (optional)">
                    <textarea name="correction" rows={3} maxLength={1000} />
                  </Field>
                )}
              {error && <p role="alert">{error}</p>}
              <div className="dialog-actions">
                <button
                  className="a-button"
                  type="button"
                  disabled={pending}
                  onClick={() => setAction(null)}
                >
                  Cancel
                </button>
                <button className="a-button primary" disabled={stale}>
                  {pending
                    ? "Applying…"
                    : "Confirm " + labels[action].toLowerCase()}
                </button>
              </div>
            </form>
          </Dialog>
        )}
      </div>
    </details>
  );
}
