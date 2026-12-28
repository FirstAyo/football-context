"use client";
import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Dialog, Field, Table, Status } from "../admin/primitives";
import { EntitySelector } from "../editorial/entity-selector";
import type { DetailData } from "./types";
type Alias = Extract<DetailData, { aliases: unknown }>["aliases"][number];
type History = {
  id: string;
  previousFixtureId: string | null;
  fixtureId: string;
  state: string;
  verification: string;
  createdAt: string;
};
export function FixtureAliases({
  prefix,
  fixtureId,
  aliases,
  deployment,
}: {
  prefix: string;
  fixtureId: string;
  aliases: Alias[];
  deployment: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Alias | null | undefined>();
  const [target, setTarget] = useState([fixtureId]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [history, setHistory] = useState<{
    id: string;
    rows: History[];
    page: number;
  } | null>(null);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(prefix + "/api/football/alias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id ?? null,
          version: editing?.version ?? 0,
          fixtureId: target[0] ?? "",
          namespace: editing?.namespace ?? String(form.get("namespace")),
          externalId: editing?.externalId ?? String(form.get("externalId")),
          state: String(form.get("state")),
          sameMatch: form.has("sameMatch"),
          verification: String(form.get("verification")),
          confirmRemap: form.has("confirmRemap"),
        }),
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error ?? "Alias change rejected");
      setNotice(
        "Verified alias change saved and audited. No external service was contacted.",
      );
      setEditing(undefined);
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Alias change failed",
      );
    } finally {
      setBusy(false);
    }
  }
  async function loadHistory(id: string, page = 1) {
    setError("");
    try {
      const response = await fetch(
        prefix + `/api/football/alias-history/${id}?page=${page}`,
      );
      if (!response.ok) throw new Error("Alias history unavailable");
      setHistory({ id, rows: await response.json(), page });
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "History unavailable",
      );
    }
  }
  const suffix =
    deployment === "local"
      ? "development"
      : deployment === "test"
        ? "test"
        : "production";
  return (
    <section className="a-panel football-panel" id="aliases">
      <h2>Verified fixture aliases</h2>
      <p>
        Aliases are optional, manually verified links to independent fixture
        identities. There is no discovery feed, team-name matching or live
        partner connection. This environment accepts only{" "}
        <code>source:{suffix}</code> namespaces.
      </p>
      <button
        className="a-button"
        onClick={() => {
          setEditing(null);
          setTarget([fixtureId]);
          setError("");
        }}
      >
        Add verified alias
      </button>
      {!aliases.length ? (
        <p>
          No aliases are associated with this fixture. It works independently.
        </p>
      ) : (
        <Table
          caption="Fixture aliases"
          headings={[
            "Namespace / external ID",
            "State",
            "Verification",
            "Actions",
          ]}
        >
          {aliases.map((alias) => (
            <tr key={alias.id}>
              <td>
                {alias.namespace}
                <small>{alias.externalId}</small>
              </td>
              <td>
                <Status good={alias.state === "active"}>{alias.state}</Status>
              </td>
              <td>{alias.verification}</td>
              <td>
                <button
                  className="a-button"
                  onClick={() => {
                    setEditing(alias);
                    setTarget([alias.fixtureId]);
                    setError("");
                  }}
                >
                  Manage / retire / remap
                </button>
                <button
                  className="a-text-button"
                  onClick={() => loadHistory(alias.id)}
                >
                  Verification history
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {error && (
        <p role="alert" className="a-alert error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {editing !== undefined && (
        <Dialog
          title={
            editing
              ? "Manage verified fixture alias"
              : "Add verified fixture alias"
          }
          onClose={() => {
            if (!busy) setEditing(undefined);
          }}
        >
          <form className="a-form" onSubmit={submit}>
            <Field label="External source namespace">
              <input
                name="namespace"
                defaultValue={editing?.namespace ?? ""}
                placeholder={`source:${suffix}`}
                required
                readOnly={Boolean(editing)}
                maxLength={64}
              />
            </Field>
            <Field label="External fixture identifier">
              <input
                name="externalId"
                defaultValue={editing?.externalId ?? ""}
                required
                readOnly={Boolean(editing)}
                maxLength={128}
              />
            </Field>
            <EntitySelector
              label="Verified independent fixture"
              kind="fixture"
              prefix={prefix}
              selected={target}
              known={[{ id: fixtureId, name: "This independent fixture" }]}
              onChange={(ids) => setTarget(ids.slice(-1))}
            />
            <Field label="Alias association state">
              <select name="state" defaultValue={editing?.state ?? "active"}>
                <option value="active">Active</option>
                <option value="retired">Retired</option>
              </select>
            </Field>
            <Field label="Editorial verification details">
              <textarea
                name="verification"
                rows={4}
                minLength={15}
                maxLength={1000}
                required
                defaultValue={editing?.verification ?? ""}
              />
            </Field>
            <label className="a-checkbox">
              <input type="checkbox" name="sameMatch" required /> I verified the
              teams, competition, season and kickoff correspond to the same
              real-world match
            </label>
            {editing && (
              <label className="a-checkbox">
                <input type="checkbox" name="confirmRemap" /> I explicitly
                confirm any remap to the selected independent fixture
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="a-button primary" disabled={busy}>
              Confirm verified alias
            </button>
          </form>
        </Dialog>
      )}
      {history && (
        <Dialog
          title="Fixture alias verification history"
          onClose={() => setHistory(null)}
        >
          {!history.rows.length ? (
            <p>No more history entries.</p>
          ) : (
            <ol className="workflow-history">
              {history.rows.map((event) => (
                <li key={event.id}>
                  <strong>{event.state}</strong>
                  <time dateTime={event.createdAt}>
                    {new Date(event.createdAt).toISOString()}
                  </time>
                  <p>{event.verification}</p>
                  <small>
                    Previous fixture:{" "}
                    {event.previousFixtureId ?? "Initial association"}
                  </small>
                  <small>Verified fixture: {event.fixtureId}</small>
                </li>
              ))}
            </ol>
          )}
          <div className="football-row-actions">
            <button
              className="a-button"
              disabled={history.page === 1}
              onClick={() => loadHistory(history.id, history.page - 1)}
            >
              Previous history page
            </button>
            <button
              className="a-button"
              disabled={history.rows.length < 20}
              onClick={() => loadHistory(history.id, history.page + 1)}
            >
              Next history page
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
