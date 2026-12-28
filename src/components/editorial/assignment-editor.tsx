"use client";
import { useState, type SubmitEvent } from "react";
import { Dialog, Field } from "../admin/primitives";
import { localDateTime } from "@/lib/editorial/workflow";
import type { workflowDetails } from "@/server/editorial/workflow";
type Task = Awaited<ReturnType<typeof workflowDetails>>["task"];
export function AssignmentEditor({
  prefix,
  articleId,
  task,
  staff,
  timeZone,
  onClose,
  onSaved,
}: {
  prefix: string;
  articleId: string;
  task: Task;
  staff: { id: string; name: string }[];
  timeZone: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(prefix + "/api/workflow/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId,
          version: task?.version ?? 0,
          writerId: String(form.get("writerId")) || null,
          reviewerId: String(form.get("reviewerId")) || null,
          collaborators: form.getAll("collaborators").map(String),
          description: String(form.get("description")),
          priority: String(form.get("priority")),
          status: String(form.get("status")),
          deadlineLocal: String(form.get("deadlineLocal")),
          timeZone: String(form.get("timeZone")),
          fold: String(form.get("fold")),
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error ?? "Assignment was not saved");
      onSaved();
      onClose();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Assignment failed",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="Editorial assignment"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="a-form" onSubmit={submit}>
        <p>
          Internal assignments grant appropriate article access; they do not
          create public author attribution. Writers and reviewers must already
          have the required staff permissions.
        </p>
        {(
          [
            ["writerId", "Assigned writer"],
            ["reviewerId", "Reviewing editor"],
          ] as const
        ).map(([key, label]) => (
          <Field label={label} key={key}>
            <select name={key} defaultValue={task?.[key] ?? ""}>
              <option value="">Unassigned</option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </Field>
        ))}
        <Field label="Collaborators (optional, at most ten)">
          <select
            name="collaborators"
            multiple
            size={5}
            defaultValue={task?.collaborators ?? []}
          >
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assignment instructions">
          <textarea
            name="description"
            maxLength={4000}
            rows={4}
            defaultValue={task?.description ?? ""}
          />
        </Field>
        <Field label="Priority">
          <select name="priority" defaultValue={task?.priority ?? "normal"}>
            {["low", "normal", "high", "urgent"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </Field>
        <Field label="Task status">
          <select name="status" defaultValue={task?.status ?? "open"}>
            {["open", "in-progress", "completed", "cancelled"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </Field>
        <Field label="Editorial deadline (optional)">
          <input
            name="deadlineLocal"
            type="datetime-local"
            defaultValue={
              task?.deadline ? localDateTime(task.deadline, task.timeZone) : ""
            }
          />
        </Field>
        <Field label="Deadline IANA time zone">
          <input
            name="timeZone"
            defaultValue={task?.timeZone ?? timeZone}
            required
            maxLength={100}
          />
        </Field>
        <Field label="If the local deadline occurs twice">
          <select name="fold" defaultValue="reject">
            <option value="reject">Ask me to choose if ambiguous</option>
            <option value="earlier">Earlier occurrence</option>
            <option value="later">Later occurrence</option>
          </select>
        </Field>
        {error && <p role="alert">{error}</p>}
        <button className="a-button primary" disabled={busy}>
          {busy ? "Saving…" : "Save editorial assignment"}
        </button>
      </form>
    </Dialog>
  );
}
