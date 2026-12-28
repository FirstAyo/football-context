"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, Status } from "../admin/primitives";
import type { DetailData } from "./types";
type Section = NonNullable<
  Extract<DetailData, { sections: unknown }>["sections"]
>[number];
export function FootballSections({
  prefix,
  hubId,
  version,
  sections,
  editable,
}: {
  prefix: string;
  hubId: string;
  version: number;
  sections: Section[];
  editable: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(sections),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  function change(index: number, patch: Partial<Section>) {
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }
  function move(index: number, offset: number) {
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(prefix + "/api/football/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hubId,
          version,
          confirmAffected: confirmed,
          sections: rows.map(({ key, label, description, enabled }) => ({
            key,
            label,
            description,
            enabled,
          })),
        }),
      });
      const value = await response.json();
      if (!response.ok)
        throw new Error(value.error ?? "Section changes rejected");
      setNotice(
        "Section configuration saved. Article associations were retained.",
      );
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="sections" className="a-panel football-panel">
      <h2>Hub sections</h2>
      <p>
        Stable section identifiers remain independent of editable labels.
        Disabling a section hides its destinations and retains underlying
        articles and placements.
      </p>
      <ol className="football-section-list">
        {rows.map((section, index) => (
          <li key={section.key}>
            <div>
              <strong>{section.key}</strong>
              <Status good={section.enabled}>
                {section.enabled ? "Enabled" : "Disabled"}
              </Status>
            </div>
            <Field label={`${section.key} display label`}>
              <input
                value={section.label}
                disabled={!editable || busy}
                maxLength={100}
                onChange={(event) =>
                  change(index, { label: event.target.value })
                }
              />
            </Field>
            <Field label={`${section.key} section description`}>
              <textarea
                value={section.description}
                disabled={!editable || busy}
                maxLength={1000}
                rows={2}
                onChange={(event) =>
                  change(index, { description: event.target.value })
                }
              />
            </Field>
            <label className="a-checkbox">
              <input
                type="checkbox"
                checked={section.enabled}
                disabled={!editable || busy}
                onChange={(event) =>
                  change(index, { enabled: event.target.checked })
                }
              />{" "}
              Enable {section.key}
            </label>
            {editable && (
              <div className="football-row-actions">
                <button
                  type="button"
                  className="a-button"
                  disabled={busy || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move ${section.key} section up`}
                >
                  Move up
                </button>
                <button
                  type="button"
                  className="a-button"
                  disabled={busy || index === rows.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${section.key} section down`}
                >
                  Move down
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="football-navigation-preview">
        <h3>Proposed public navigation</h3>
        <ol aria-label="Proposed hub navigation">
          {rows
            .filter((row) => row.enabled)
            .map((row) => (
              <li key={row.key}>{row.label}</li>
            ))}
        </ol>
        <p>
          This is a configuration preview. Public hub routes are a later phase.
        </p>
      </div>
      {editable && (
        <>
          <label className="a-checkbox">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{" "}
            I confirm hiding any affected current or retained section placements
          </label>
          <button
            type="button"
            className="a-button primary"
            disabled={busy}
            onClick={save}
          >
            Save section configuration
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="a-alert error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
