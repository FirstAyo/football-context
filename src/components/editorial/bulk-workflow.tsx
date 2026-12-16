"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "../admin/primitives";
import type { ArticleList } from "./types";
export function BulkWorkflow({
  prefix,
  rows,
  permissions,
}: {
  prefix: string;
  rows: ArticleList["rows"];
  permissions: string[];
}) {
  const router = useRouter();
  const [action, setAction] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<
    { id: string; ok: boolean; error?: string }[]
  >([]);
  const [error, setError] = useState("");
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(prefix + "/api/workflow/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          items: rows.map((row) => ({
            articleId: row.id,
            articleVersion: row.version,
            workflowVersion: row.workflowVersion,
          })),
        }),
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error ?? "Bulk action rejected");
      setResults(value.results);
      setAction(null);
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Bulk action failed",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="workflow-row-actions">
        {["submit", "withdraw", "unpublish"]
          .filter((item) => permissions.includes("articles." + item))
          .map((item) => (
            <button
              className="a-button"
              key={item}
              disabled={busy || !rows.length || rows.length > 20}
              onClick={() => setAction(item)}
            >
              {item === "submit"
                ? "Submit selected"
                : item === "withdraw"
                  ? "Withdraw selected"
                  : "Unpublish selected"}
            </button>
          ))}
      </div>
      {results.length > 0 && (
        <div role="status">
          <p>Each article was checked separately.</p>
          <ul>
            {results.map((result) => (
              <li key={result.id}>
                {rows.find((row) => row.id === result.id)?.title ?? result.id}:{" "}
                {result.ok ? "Completed" : result.error}
              </li>
            ))}
          </ul>
        </div>
      )}
      {action && (
        <Dialog
          title="Confirm selected workflow changes"
          onClose={() => {
            if (!busy) setAction(null);
          }}
        >
          <p>
            {action} {rows.length} selected articles. Each saved version and
            permission is checked independently; one denial does not undo
            successful items. Up to 20 articles per request. Publication is
            never a bulk action.
          </p>
          {error && <p role="alert">{error}</p>}
          <button
            className="a-button primary"
            disabled={busy}
            onClick={confirm}
          >
            Confirm selected workflow changes
          </button>
        </Dialog>
      )}
    </>
  );
}
