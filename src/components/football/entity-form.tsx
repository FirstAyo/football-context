"use client";
import { useState, type SubmitEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Field } from "../admin/primitives";
import { EntitySelector } from "../editorial/entity-selector";
import { MediaPicker } from "../editorial/media-picker";
import { localDateTime } from "@/lib/editorial/workflow";
import { slugify } from "@/lib/editorial/content";
import type { DetailData, DirectoryData, FootballResource } from "./types";
function hasField<Key extends string>(
  row: object,
  key: Key,
): row is object & Record<Key, unknown> {
  return key in row;
}
const text = (row: object | null, key: string) =>
  row && hasField(row, key) ? String(row[key] ?? "") : "";
export function FootballEntityForm({
  prefix,
  resource,
  detail,
  classifications,
  permissions,
  onSaved,
}: {
  prefix: string;
  resource: FootballResource;
  detail?: DetailData;
  classifications: DirectoryData["classifications"];
  permissions: string[];
  onSaved?: (id: string) => void;
}) {
  const router = useRouter(),
    row = detail?.row ?? null;
  const archived =
    row &&
    ("archivedAt" in row ? Boolean(row.archivedAt) : row.status === "archived");
  const canEdit =
    permissions.includes(
      resource === "competitions"
        ? "competitions.manage"
        : resource === "teams"
          ? "teams.manage"
          : resource === "seasons"
            ? "seasons.manage"
            : "fixtures.manage",
    ) && !archived;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [manualSlug, setManualSlug] = useState(Boolean(row));
  const [slug, setSlug] = useState(
    text(row, resource === "seasons" ? "key" : "slug"),
  );
  const [competition, setCompetition] = useState<string[]>(
    text(row, "competitionId") ? [text(row, "competitionId")] : [],
  );
  const [season, setSeason] = useState<string[]>(
    text(row, "seasonId") ? [text(row, "seasonId")] : [],
  );
  const [home, setHome] = useState<string[]>(
      text(row, "homeId") ? [text(row, "homeId")] : [],
    ),
    [away, setAway] = useState<string[]>(
      text(row, "awayId") ? [text(row, "awayId")] : [],
    );
  const members = detail?.members ?? [];
  const [teams, setTeams] = useState(members.map((m) => m.id));
  const [logo, setLogo] = useState<string | null>(text(row, "logoId") || null),
    [cover, setCover] = useState<string | null>(text(row, "coverId") || null),
    [picking, setPicking] = useState<"logo" | "cover" | null>(null);
  const choices =
    detail?.related ?? (detail?.competition ? [detail.competition] : []);
  const seasonChoices = detail?.season ? [detail.season] : [];
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || busy) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "");
    let data: unknown;
    let operation: string;
    if (resource === "competitions" || resource === "teams") {
      operation = "hub-save";
      data = {
        kind: resource === "competitions" ? "competition" : "team",
        name: value("name"),
        shortName: value("shortName"),
        slug,
        alternativeNames: value("alternativeNames")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        classification: value("classification"),
        region: value("region"),
        governingOrganization: value("governingOrganization"),
        founded: value("founded"),
        stadium: value("stadium"),
        description: value("description"),
        overview: value("overview"),
        seoTitle: value("seoTitle"),
        seoDescription: value("seoDescription"),
        logoId: logo,
        coverId: cover,
        visible: form.has("visible"),
        ready: form.has("ready"),
      };
    } else if (resource === "seasons") {
      operation = "season-save";
      data = {
        competitionId: competition[0] ?? "",
        name: value("name"),
        key: slug,
        startsOn: value("startsOn") || null,
        endsOn: value("endsOn") || null,
        status: value("status"),
        current: form.has("current"),
        teamIds: teams,
        confirmMembershipChanges: form.has("confirmMembershipChanges"),
      };
    } else {
      operation = "fixture-save";
      data = {
        competitionId: competition[0] ?? "",
        seasonId: season[0] ?? "",
        homeId: home[0] ?? "",
        awayId: away[0] ?? "",
        localTime: value("localTime"),
        timeZone: value("timeZone"),
        fold: value("fold"),
        venue: value("venue"),
        round: value("round"),
        status: value("status"),
        membershipPolicy: value("membershipPolicy"),
        membershipReason: value("membershipReason"),
      };
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(prefix + "/api/football/" + operation, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row?.id ?? null,
          version: row?.version ?? 0,
          data,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error ??
            "Could not save. Check required fields, relationships and the latest version.",
        );
      setNotice("Saved to the independent football database.");
      if (onSaved) onSaved(result.id);
      else router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  const hubForm = resource === "competitions" || resource === "teams";
  const kind = resource === "competitions" ? "competition" : "team";
  const statuses =
    resource === "seasons"
      ? ["upcoming", "active", "completed", "archived"]
      : ["upcoming", "live", "completed", "postponed", "cancelled", "archived"];
  return (
    <form className="a-form football-entity-form" onSubmit={submit}>
      {archived && (
        <p className="a-alert">
          This record is archived. Restore it before editing; historical
          relationships remain retained.
        </p>
      )}
      {!canEdit && !archived && (
        <p className="a-alert">
          Read-only football record. Your role cannot save changes.
        </p>
      )}
      <fieldset disabled={!canEdit || busy}>
        <legend>
          {hubForm
            ? "Entity information"
            : resource === "seasons"
              ? "Season / edition information"
              : "Manually maintained fixture"}
        </legend>
        {resource !== "fixtures" && (
          <>
            <Field
              label={resource === "seasons" ? "Season / edition name" : "Name"}
            >
              <input
                name="name"
                defaultValue={text(row, "name")}
                required
                maxLength={160}
                onChange={(event) => {
                  if (!manualSlug) setSlug(slugify(event.target.value));
                }}
              />
            </Field>
            <Field
              label={
                resource === "seasons"
                  ? "Season URL-safe key"
                  : "Canonical slug"
              }
            >
              <input
                name="slug"
                value={slug}
                onChange={(event) => {
                  setManualSlug(true);
                  setSlug(event.target.value);
                }}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                maxLength={140}
                required
              />
            </Field>
          </>
        )}
        {hubForm ? (
          <>
            <div className="football-field-grid">
              <Field label="Short name">
                <input
                  name="shortName"
                  defaultValue={text(row, "shortName")}
                  maxLength={60}
                />
              </Field>
              <Field label="Classification">
                <select
                  name="classification"
                  defaultValue={
                    text(row, "classification") ||
                    classifications.find((c) => c.kind === kind)?.key
                  }
                  required
                >
                  {classifications
                    .filter((c) => c.kind === kind)
                    .map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Country or geographical region">
                <input
                  name="region"
                  defaultValue={text(row, "region")}
                  maxLength={160}
                />
              </Field>
              {resource === "competitions" ? (
                <Field label="Governing organization">
                  <input
                    name="governingOrganization"
                    defaultValue={text(row, "governingOrganization")}
                    maxLength={160}
                  />
                </Field>
              ) : (
                <>
                  <Field label="Founding information (optional)">
                    <input
                      name="founded"
                      defaultValue={text(row, "founded")}
                      maxLength={160}
                    />
                  </Field>
                  <Field label="Stadium information (optional)">
                    <input
                      name="stadium"
                      defaultValue={text(row, "stadium")}
                      maxLength={240}
                    />
                  </Field>
                </>
              )}
            </div>
            <Field label="Alternative names (one per line)">
              <textarea
                name="alternativeNames"
                rows={3}
                defaultValue={
                  row && "alternativeNames" in row
                    ? row.alternativeNames.join("\n")
                    : ""
                }
              />
            </Field>
            <Field label="Description">
              <textarea
                name="description"
                rows={3}
                defaultValue={text(row, "description")}
                maxLength={3000}
              />
            </Field>
            <Field label="Original editorial overview">
              <textarea
                name="overview"
                rows={6}
                defaultValue={text(row, "overview")}
                maxLength={12000}
              />
            </Field>
            <p className="a-muted">
              Enter verified, original information. Factual football data and
              copyrighted logos are never downloaded or fabricated
              automatically.
            </p>
            <div className="football-media-controls">
              {(["logo", "cover"] as const).map((type) => {
                const id = type === "logo" ? logo : cover;
                return (
                  <div key={type}>
                    {id && (
                      <Image
                        unoptimized
                        src={prefix + `/api/editorial/media/${id}/file`}
                        alt={`Selected ${type}`}
                        width={96}
                        height={96}
                      />
                    )}
                    <span>{type === "logo" ? "Logo" : "Cover image"}</span>
                    {(permissions.includes("media.upload") ||
                      permissions.includes("media.read-any")) && (
                      <button
                        type="button"
                        className="a-button"
                        onClick={() => setPicking(type)}
                      >
                        Choose {kind} {type}
                      </button>
                    )}
                    {id && (
                      <button
                        type="button"
                        className="a-text-button"
                        onClick={() =>
                          type === "logo" ? setLogo(null) : setCover(null)
                        }
                      >
                        Remove {type}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <Field label="SEO title">
              <input
                name="seoTitle"
                maxLength={240}
                defaultValue={text(row, "seoTitle")}
              />
            </Field>
            <Field label="SEO description">
              <textarea
                name="seoDescription"
                maxLength={1000}
                rows={3}
                defaultValue={text(row, "seoDescription")}
              />
            </Field>
            <label className="a-checkbox">
              <input
                type="checkbox"
                name="visible"
                defaultChecked={row && "visible" in row ? row.visible : false}
              />{" "}
              Public visibility intent
            </label>
            <label className="a-checkbox">
              <input
                type="checkbox"
                name="ready"
                defaultChecked={row && "ready" in row ? row.ready : false}
              />{" "}
              Editorial hub is ready (requires an original overview)
            </label>
            <p>
              Effective public configuration changes also require
              placement-management permission. No public hub page is created in
              this phase.
            </p>
          </>
        ) : (
          <>
            <EntitySelector
              label="Competition"
              kind="competition"
              prefix={prefix}
              selected={competition}
              known={choices}
              disabled={!canEdit || (resource === "seasons" && Boolean(row))}
              onChange={(ids) => {
                setCompetition(ids.slice(-1));
                setSeason([]);
              }}
            />
            {resource === "seasons" ? (
              <>
                <div className="football-field-grid">
                  <Field label="Season start date">
                    <input
                      type="date"
                      name="startsOn"
                      defaultValue={text(row, "startsOn")}
                    />
                  </Field>
                  <Field label="Season end date">
                    <input
                      type="date"
                      name="endsOn"
                      defaultValue={text(row, "endsOn")}
                    />
                  </Field>
                </div>
                <EntitySelector
                  label="Participating teams"
                  kind="team"
                  prefix={prefix}
                  selected={teams}
                  known={members}
                  disabled={!canEdit}
                  onChange={setTeams}
                />
                <label className="a-checkbox">
                  <input
                    type="checkbox"
                    name="current"
                    defaultChecked={
                      row && "current" in row ? row.current : false
                    }
                  />{" "}
                  Current edition for this competition
                </label>
                {row && (
                  <label className="a-checkbox">
                    <input type="checkbox" name="confirmMembershipChanges" />{" "}
                    Confirm intentional changes to this historical membership
                    list
                  </label>
                )}
                <p>
                  A team can belong to several competition seasons. This changes
                  only this edition; historical membership is not inferred from
                  the current season.
                </p>
              </>
            ) : (
              <>
                <EntitySelector
                  label="Season or edition"
                  kind="season"
                  prefix={prefix}
                  selected={season}
                  known={seasonChoices}
                  disabled={!canEdit}
                  onChange={(ids) => setSeason(ids.slice(-1))}
                />
                <div className="football-field-grid">
                  <EntitySelector
                    label="Home team"
                    kind="team"
                    prefix={prefix}
                    selected={home}
                    known={choices}
                    disabled={!canEdit}
                    onChange={(ids) => setHome(ids.slice(-1))}
                  />
                  <EntitySelector
                    label="Away team"
                    kind="team"
                    prefix={prefix}
                    selected={away}
                    known={choices}
                    disabled={!canEdit}
                    onChange={(ids) => setAway(ids.slice(-1))}
                  />
                  <Field label="Kickoff date and local time">
                    <input
                      name="localTime"
                      type="datetime-local"
                      required
                      defaultValue={
                        row && "kickoff" in row
                          ? localDateTime(row.kickoff, row.timeZone)
                          : ""
                      }
                    />
                  </Field>
                  <Field label="Kickoff IANA time zone">
                    <input
                      name="timeZone"
                      required
                      maxLength={100}
                      defaultValue={text(row, "timeZone") || "UTC"}
                    />
                  </Field>
                  <Field label="Repeated local-time occurrence">
                    <select name="fold" defaultValue="reject">
                      <option value="reject">
                        Require an explicit choice if repeated
                      </option>
                      <option value="earlier">Earlier occurrence</option>
                      <option value="later">Later occurrence</option>
                    </select>
                  </Field>
                  <Field label="Venue (optional)">
                    <input
                      name="venue"
                      maxLength={240}
                      defaultValue={text(row, "venue")}
                    />
                  </Field>
                  <Field label="Stage or round (optional)">
                    <input
                      name="round"
                      maxLength={120}
                      defaultValue={text(row, "round")}
                    />
                  </Field>
                </div>
                <Field label="Team membership validation">
                  <select
                    name="membershipPolicy"
                    defaultValue={text(row, "membershipPolicy") || "strict"}
                  >
                    <option value="strict">
                      Both teams are members of this exact season
                    </option>
                    {(permissions.includes("fixtures.override-membership") ||
                      text(row, "membershipPolicy") ===
                        "verified-exception") && (
                      <option value="verified-exception">
                        Explicitly verified exceptional membership
                      </option>
                    )}
                  </select>
                </Field>
                <Field label="Membership exception verification (if applicable)">
                  <textarea
                    name="membershipReason"
                    maxLength={1000}
                    rows={3}
                    defaultValue={text(row, "membershipReason")}
                  />
                </Field>
                <p>
                  Fixture status is entered manually. There is no live score
                  feed or automatic synchronization. Changing kickoff preserves
                  the fixture UUID.
                </p>
              </>
            )}
            <Field
              label={
                resource === "fixtures"
                  ? "Manually maintained fixture status"
                  : "Season lifecycle"
              }
            >
              <select
                name="status"
                defaultValue={text(row, "status") || "upcoming"}
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </Field>
          </>
        )}
        <button className="a-button primary" disabled={!canEdit || busy}>
          {busy
            ? "Saving…"
            : `Save ${resource === "competitions" ? "competition" : resource === "teams" ? "team" : resource === "seasons" ? "season" : "fixture"}`}
        </button>
      </fieldset>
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
      {picking && (
        <MediaPicker
          prefix={prefix}
          onClose={() => setPicking(null)}
          onSelect={(image) => {
            if (picking === "logo") setLogo(image.id);
            else setCover(image.id);
            setPicking(null);
          }}
        />
      )}
    </form>
  );
}
