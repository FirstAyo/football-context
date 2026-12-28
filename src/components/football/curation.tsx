"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EntitySelector } from "../editorial/entity-selector";
import { useEditorialCommand } from "../editorial/commands";
import { EditorialFeedback } from "../editorial/shared";
import type { CurationData } from "./types";
export function FootballCuration({
  prefix,
  hubId,
  fixtureId,
  version,
  data,
}: {
  prefix: string;
  hubId?: string;
  fixtureId?: string;
  version: number;
  data: CurationData;
}) {
  const router = useRouter(),
    command = useEditorialCommand(prefix, "football");
  const known = data.articles ?? [];
  const [candidate, setCandidate] = useState<string[]>(
    data.primary?.pendingArticleId
      ? [data.primary.pendingArticleId]
      : data.primary?.articleId
        ? [data.primary.articleId]
        : [],
  );
  const [loaded, setLoaded] = useState<{
      id: string;
      version: number;
      title: string;
    } | null>(null),
    [lookupError, setLookupError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [features, setFeatures] = useState(data.featured.map((f) => f.id));
  const [featureConfirmed, setFeatureConfirmed] = useState(false);
  useEffect(() => {
    if (!candidate[0]) return;
    const controller = new AbortController();
    fetch(prefix + "/api/editorial/articles/" + candidate[0], {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Article unavailable or not permitted");
        return response.json();
      })
      .then((value) => {
        setLoaded({
          id: value.id,
          version: value.version,
          title: value.snapshot.title,
        });
        setLookupError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setLookupError(
            error instanceof Error ? error.message : "Article lookup failed",
          );
      });
    return () => controller.abort();
  }, [candidate, prefix]);
  const candidateVersion =
    loaded && candidate[0] === loaded.id ? loaded.version : null;
  function move(index: number, offset: number) {
    setFeatures((current) => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }
  return (
    <section className="a-panel football-panel" id="curation">
      <h2>Primary and featured curation</h2>
      <EditorialFeedback command={command} />
      <p>
        {fixtureId
          ? "The effective primary must be an eligible published pre-match analysis of this exact fixture."
          : "The effective primary About article must be published and associated with this hub's enabled About section."}{" "}
        Preparing a different draft never removes an existing effective
        published selection.
      </p>
      <div className="football-curation-grid">
        <section>
          <h3>
            {fixtureId ? "Primary pre-match analysis" : "Primary About article"}
          </h3>
          <p>
            Configured current article:{" "}
            {known.find((a) => a.id === data.primary?.articleId)?.name ??
              (data.primary?.articleId
                ? "Restricted article"
                : "None selected")}
          </p>
          {data.primary?.pendingArticleId && (
            <p className="a-alert">
              Pending exact working version {data.primary.pendingVersion}:{" "}
              {known.find((a) => a.id === data.primary?.pendingArticleId)
                ?.name ?? "Restricted article"}
              . It activates only when that same version is published with
              appropriate associations and the preparing curator remains
              authorized.
            </p>
          )}
          <EntitySelector
            label="Primary article candidate"
            kind="article"
            prefix={prefix}
            selected={candidate}
            known={known}
            onChange={(ids) => {
              setCandidate(ids.slice(-1));
              setConfirmed(false);
            }}
          />
          {candidateVersion && (
            <p>
              Selected saved version {candidateVersion}: {loaded?.title}.{" "}
              <a href={prefix + "/articles/" + candidate[0] + "/preview"}>
                Review private preview
              </a>
            </p>
          )}
          {lookupError && <p role="alert">{lookupError}</p>}
          <label className="a-checkbox">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{" "}
            Confirm any replacement or removal of the configured primary
            selection
          </label>
          <button
            className="a-button primary"
            disabled={
              command.busy || Boolean(candidate.length && !candidateVersion)
            }
            onClick={async () => {
              const value = await command.send(
                "primary",
                {
                  hubId: hubId ?? null,
                  fixtureId: fixtureId ?? null,
                  articleId: candidate[0] ?? null,
                  ...(candidateVersion
                    ? { articleVersion: candidateVersion }
                    : {}),
                  version: data.primary?.version ?? 0,
                  confirmReplacement: confirmed,
                },
                "Primary selection saved; unpublished candidates remain pending.",
              );
              if (value) router.refresh();
            }}
          >
            Save primary selection
          </button>
        </section>
        {hubId && (
          <section>
            <h3>Featured articles</h3>
            <p>
              Configured drafts remain private until an eligible edition is
              published with a section association to this hub. Ordering is
              explicit and keyboard accessible.
            </p>
            <EntitySelector
              label="Featured articles"
              kind="article"
              prefix={prefix}
              selected={features}
              known={known}
              onChange={(ids) => setFeatures(ids.slice(0, 20))}
            />
            <ol className="football-featured-list">
              {features.map((id, index) => (
                <li key={id}>
                  <a href={prefix + "/articles/" + id}>
                    {known.find((a) => a.id === id)?.name ?? "Selected article"}
                  </a>
                  <button
                    className="a-button"
                    disabled={command.busy || index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move featured article ${index + 1} up`}
                  >
                    Up
                  </button>
                  <button
                    className="a-button"
                    disabled={command.busy || index === features.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move featured article ${index + 1} down`}
                  >
                    Down
                  </button>
                </li>
              ))}
            </ol>
            <label className="a-checkbox">
              <input
                type="checkbox"
                checked={featureConfirmed}
                onChange={(event) => setFeatureConfirmed(event.target.checked)}
              />{" "}
              Confirm featured replacements and removals
            </label>
            <button
              className="a-button primary"
              disabled={command.busy}
              onClick={() =>
                command.send(
                  "featured",
                  {
                    hubId,
                    version,
                    articleIds: features,
                    confirmReplacement: featureConfirmed,
                  },
                  "Featured curation saved.",
                )
              }
            >
              Save featured articles
            </button>
          </section>
        )}
      </div>
    </section>
  );
}
