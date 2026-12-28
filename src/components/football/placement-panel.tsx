"use client";
import { useEffect, useState } from "react";
import { EntitySelector } from "../editorial/entity-selector";
import { Status, Dialog } from "../admin/primitives";
import type { ArticleInput } from "@/lib/editorial/content";
import { matchTypes, type FootballInput } from "@/lib/football/contracts";
import type {
  sectionOptions,
  placementPreview,
} from "@/server/football/queries";
type Option = Awaited<ReturnType<typeof sectionOptions>>[number];
type Preview = Awaited<ReturnType<typeof placementPreview>>;
export function FootballPlacementPanel({
  prefix,
  id,
  article,
  disabled,
  onChange,
  onValidityChange,
}: {
  prefix: string;
  id: string | null;
  article: ArticleInput;
  disabled: boolean;
  onChange: (value: FootballInput) => void;
  onValidityChange: (valid: boolean) => void;
}) {
  const value = article.football;
  const [options, setOptions] = useState<Option[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState<{ data: Preview; hash: string } | null>(
      null,
    ),
    [previewOpen, setPreviewOpen] = useState(false);
  const selected = [...value.competitions, ...value.teams];
  const ids = selected
    .map((h) => h.id)
    .sort()
    .join(",");
  const valid =
    selected.every(
      (h) =>
        h.sections.length > 0 &&
        (!h.primaryAbout || h.sections.includes("about")),
    ) &&
    value.fixtures.every(
      (f) => !f.primaryAnalysis || f.type === "pre-match-analysis",
    );
  useEffect(() => {
    onValidityChange(valid);
  }, [valid, onValidityChange]);
  useEffect(() => {
    if (!ids || !article.categoryId) return;
    const controller = new AbortController();
    fetch(
      prefix +
        "/api/football/section-options?categoryId=" +
        encodeURIComponent(article.categoryId) +
        "&ids=" +
        encodeURIComponent(ids),
      { signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Section options could not be loaded");
        return response.json();
      })
      .then((rows) => {
        setOptions(rows);
        setError("");
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : "Placement options unavailable",
          );
      });
    return () => controller.abort();
  }, [prefix, ids, article.categoryId]);
  function hubs(key: "competitions" | "teams", newIds: string[]) {
    onChange({
      ...value,
      [key]: newIds.slice(0, 20).map(
        (id) =>
          value[key].find((h) => h.id === id) ?? {
            id,
            sections: [],
            mode: "manual",
            primaryAbout: false,
            featured: false,
          },
      ),
    });
  }
  function change(
    key: "competitions" | "teams",
    id: string,
    patch: Partial<FootballInput["competitions"][number]>,
  ) {
    onChange({
      ...value,
      [key]: value[key].map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    });
  }
  async function inspect() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(prefix + "/api/football/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, article }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error ??
            "Complete the draft's basic title/category and section selections before previewing",
        );
      setPreview({ data, hash: JSON.stringify(article) });
      setPreviewOpen(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Placement preview unavailable",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="football-placement">
      <summary>Football associations & placement</summary>
      <div className="settings-section">
        <p>
          Optional for general football articles. Each entity has independent
          section choices. Category suggestions never overwrite a confirmed
          placement.
        </p>
        {(["competitions", "teams"] as const).map((key) => (
          <section key={key}>
            <EntitySelector
              label={
                key === "competitions"
                  ? "Associated competitions"
                  : "Associated teams"
              }
              kind={key === "competitions" ? "competition" : "team"}
              prefix={prefix}
              selected={value[key].map((row) => row.id)}
              known={options.filter(
                (option) =>
                  option.kind ===
                  (key === "competitions" ? "competition" : "team"),
              )}
              disabled={disabled}
              onChange={(newIds) => hubs(key, newIds)}
            />
            {value[key].map((row) => {
              const option = options.find((item) => item.id === row.id),
                available = option?.available ?? [];
              const retained = row.sections.filter(
                (section) => !available.some((s) => s.key === section),
              );
              return (
                <div key={row.id} className="football-placement-card">
                  <strong>{option?.name ?? "Loading entity details…"}</strong>
                  <p>
                    <Status>
                      {row.mode === "confirmed-suggestion"
                        ? "Confirmed suggestion"
                        : "Manual placement"}
                    </Status>
                  </p>
                  {option && (!option.visible || !option.ready) && (
                    <p className="a-alert">
                      This hub is not ready for public visibility. Its discovery
                      placements remain hidden.
                    </p>
                  )}
                  {option?.archivedAt && (
                    <p className="a-alert error">
                      This entity is archived and blocks publication until
                      resolved.
                    </p>
                  )}
                  {option?.suggested?.length ? (
                    <button
                      className="a-button"
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        change(key, row.id, {
                          sections: option.suggested as typeof row.sections,
                          mode: "confirmed-suggestion",
                          primaryAbout: false,
                        })
                      }
                    >
                      Confirm suggested sections:{" "}
                      {option.suggested
                        .map(
                          (s) => available.find((a) => a.key === s)?.label ?? s,
                        )
                        .join(", ")}
                    </button>
                  ) : (
                    <p>
                      No suitable enabled suggestion. Explicitly choose a
                      supported section or remove this association.
                    </p>
                  )}
                  <fieldset disabled={disabled}>
                    <legend>
                      Sections for {option?.name ?? "this entity"}
                    </legend>
                    {[
                      ...available,
                      ...retained.map((section) => ({
                        key: section,
                        label: section + " (disabled or retained)",
                      })),
                    ].map((section) => (
                      <label key={section.key}>
                        <input
                          type="checkbox"
                          checked={row.sections.includes(
                            section.key as (typeof row.sections)[number],
                          )}
                          onChange={(event) => {
                            const sections = event.target.checked
                              ? [
                                  ...row.sections,
                                  section.key as (typeof row.sections)[number],
                                ]
                              : row.sections.filter(
                                  (key) => key !== section.key,
                                );
                            change(key, row.id, {
                              sections,
                              mode: "manual",
                              primaryAbout:
                                sections.includes("about") && row.primaryAbout,
                            });
                          }}
                        />
                        {section.label}
                      </label>
                    ))}
                  </fieldset>
                  {!row.sections.length && (
                    <p role="status">
                      Choose and confirm at least one section to save this
                      association.
                    </p>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={row.primaryAbout}
                      disabled={disabled || !row.sections.includes("about")}
                      onChange={(event) =>
                        change(key, row.id, {
                          primaryAbout: event.target.checked,
                        })
                      }
                    />{" "}
                    Request primary About placement
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={row.featured}
                      disabled={disabled}
                      onChange={(event) =>
                        change(key, row.id, { featured: event.target.checked })
                      }
                    />{" "}
                    Request featured placement
                  </label>
                  <a
                    className="a-text-button"
                    href={prefix + "/" + key + "/" + row.id}
                  >
                    View entity configuration
                  </a>
                </div>
              );
            })}
          </section>
        ))}
        <EntitySelector
          label="Related fixtures"
          kind="fixture"
          prefix={prefix}
          selected={value.fixtures.map((row) => row.id)}
          known={
            preview?.data.fixtures.map((row) => ({
              id: row.id,
              name: row.name,
            })) ?? []
          }
          disabled={disabled}
          onChange={(newIds) =>
            onChange({
              ...value,
              fixtures: newIds.slice(0, 20).map(
                (id) =>
                  value.fixtures.find((f) => f.id === id) ?? {
                    id,
                    type: "general",
                    primaryAnalysis: false,
                  },
              ),
            })
          }
        />
        {value.fixtures.map((row) => (
          <div className="football-placement-card" key={row.id}>
            <a href={prefix + "/fixtures/" + row.id}>
              {preview?.data.fixtures.find((f) => f.id === row.id)?.name ??
                "View independent fixture"}
            </a>
            <label>
              Match-related editorial type
              <select
                value={row.type}
                disabled={disabled}
                onChange={(event) =>
                  onChange({
                    ...value,
                    fixtures: value.fixtures.map((f) =>
                      f.id === row.id
                        ? {
                            ...f,
                            type: event.target.value as typeof f.type,
                            primaryAnalysis:
                              event.target.value === "pre-match-analysis" &&
                              f.primaryAnalysis,
                          }
                        : f,
                    ),
                  })
                }
              >
                {matchTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                disabled={disabled || row.type !== "pre-match-analysis"}
                checked={row.primaryAnalysis}
                onChange={(event) =>
                  onChange({
                    ...value,
                    fixtures: value.fixtures.map((f) =>
                      f.id === row.id
                        ? { ...f, primaryAnalysis: event.target.checked }
                        : f,
                    ),
                  })
                }
              />{" "}
              Request primary pre-match analysis
            </label>
          </div>
        ))}
        <p>
          Requests remain editorial intent. An authorized curator must
          explicitly prepare or select primary/featured placements on the entity
          or fixture page. Draft requests do not replace published selections.
        </p>
        {!valid && (
          <p role="alert" className="a-alert error">
            Finish the section choices or remove incomplete associations before
            saving or publishing.
          </p>
        )}
        <button
          className="a-button"
          type="button"
          disabled={busy || !valid || !article.title || !article.categoryId}
          onClick={inspect}
        >
          {busy ? "Preparing placement preview…" : "Preview destinations"}
        </button>
        {error && (
          <p role="alert" className="a-alert error">
            {error}
          </p>
        )}
        {preview && preview.hash !== JSON.stringify(article) && (
          <p role="status">
            The preview refers to earlier edits. Refresh it to inspect the
            current working revision.
          </p>
        )}
        {previewOpen && preview && (
          <Dialog
            title="Article placement preview"
            onClose={() => setPreviewOpen(false)}
          >
            <PlacementPreview data={preview.data} />
          </Dialog>
        )}
      </div>
    </details>
  );
}
function PlacementPreview({ data }: { data: Preview }) {
  return (
    <div className="football-placement-preview">
      <p>
        <strong>Proposed canonical article URL</strong>
        <br />
        <code>{data.canonicalUrl}</code>
      </p>
      <h3>Proposed working destinations</h3>
      <p>Primary category: {data.category?.name ?? "Unavailable category"}</p>
      <ul>
        {[...data.proposed.competitions, ...data.proposed.teams].map((h) => (
          <li key={h.id}>
            {h.name}:{" "}
            {h.sections
              .map(
                (section) =>
                  data.options
                    .find((o) => o.id === h.id)
                    ?.available?.find((a) => a.key === section)?.label ??
                  section,
              )
              .join(", ")}
          </li>
        ))}
        {data.topics.map((topic) => (
          <li key={topic.id}>Knowledge topic: {topic.name}</li>
        ))}
        {data.series.map((series) => (
          <li key={series.id}>
            Series: {series.name}, chapter {series.position}
          </li>
        ))}
        {data.proposed.fixtures.map((f) => (
          <li key={f.id}>
            {data.fixtures.find((match) => match.id === f.id)?.name ??
              "Unavailable fixture"}
            : {f.type}
          </li>
        ))}
      </ul>
      <h3>Current published placements</h3>
      {!data.currentPublished ? (
        <p>This article has no current public edition.</p>
      ) : (
        <>
          <p>Category: {data.currentPublished.category.name}</p>
          <code>{data.currentPublished.canonicalUrl}</code>
          <ul>
            {data.currentPublished.collections
              .filter((item) => item.kind === "topic" || item.kind === "series")
              .map((item) => (
                <li key={item.id}>
                  {item.kind}: {item.name}
                </li>
              ))}
            {[
              ...data.currentPublished.football.competitions,
              ...data.currentPublished.football.teams,
            ].map((h) => (
              <li key={h.id}>
                {h.name}: {h.sections.join(", ")}
              </li>
            ))}
            {data.currentPublished.football.fixtures.map((f) => (
              <li key={f.id}>
                Fixture {f.id}: {f.type}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Destinations that would be removed</h3>
      {data.currentEffective && (
        <p>
          Currently effective football destinations:{" "}
          {data.currentEffective.competitions.reduce(
            (total, h) => total + h.sections.length,
            0,
          ) +
            data.currentEffective.teams.reduce(
              (total, h) => total + h.sections.length,
              0,
            )}{" "}
          enabled hub sections and {data.currentEffective.fixtures.length}{" "}
          visible fixtures. Retained published associations may be hidden by
          current entity or section configuration.
        </p>
      )}
      {data.removed.length ? (
        <ul>
          {data.removed.map((value) => (
            <li key={value}>
              <code>{value}</code>
            </li>
          ))}
        </ul>
      ) : (
        <p>No currently published destinations would be removed.</p>
      )}
      <h3>Primary / featured requests</h3>
      <p>
        {data.requests.about.length} About requests;{" "}
        {data.requests.featured.length} featured requests;{" "}
        {data.requests.analysis.length} pre-match analysis requests. These
        require separate authorized curation.
      </p>
      <p>
        {data.configuredPrimary.length} configured current/pending primary
        selections and {data.configuredFeatured.length} configured featured
        placements refer to this article. Their effectiveness remains subject to
        publication and entity/section eligibility.
      </p>
      <h3>Publication blockers</h3>
      {data.blockers.length ? (
        <ul>
          {data.blockers.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : (
        <p>No mandatory blockers found for this working snapshot.</p>
      )}
      <h3>Visibility warnings</h3>
      {data.warnings.length ? (
        <ul>
          {data.warnings.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : (
        <p>No entity visibility warning found.</p>
      )}
      <h3>Editorial recommendations</h3>
      <ul>
        {data.recommendations.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
      <p>
        This preview is read-only. It does not save, approve or publish content.
      </p>
    </div>
  );
}
