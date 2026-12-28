"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "../admin/shell";
import { PageHeader, Table, Status, Dialog } from "../admin/primitives";
import { useEditorialCommand } from "../editorial/commands";
import { EditorialFeedback } from "../editorial/shared";
import { FootballEntityForm } from "./entity-form";
import { FootballSections } from "./sections";
import { FootballCuration } from "./curation";
import { FixtureAliases } from "./aliases";
import {
  managementPermission,
  resourceTitles,
  type DetailData,
  type DirectoryData,
  type CurationData,
  type ShellProps,
} from "./types";
export function FootballDetail({
  detail,
  catalog,
  curation,
  deployment,
  shell,
  name,
  prefix,
  authPath,
}: {
  detail: DetailData;
  catalog: { classifications: DirectoryData["classifications"] };
  curation: CurationData;
  deployment: string;
} & ShellProps) {
  const router = useRouter(),
    command = useEditorialCommand(prefix, "football");
  const [confirmation, setConfirmation] = useState<
      "archive" | "restore" | "delete" | null
    >(null),
    [notice, setNotice] = useState("");
  const row = detail.row;
  const isHub = "kind" in row;
  const archived = isHub ? Boolean(row.archivedAt) : row.status === "archived";
  const title =
    "name" in row
      ? row.name
      : "related" in detail
        ? `${detail.related?.find((h) => h.id === row.homeId)?.name ?? "Home team"} vs ${detail.related?.find((h) => h.id === row.awayId)?.name ?? "Away team"}`
        : "Football record";
  const canManage = shell.permissions.includes(
    managementPermission[detail.resource],
  );
  const canCurate = shell.permissions.includes("placements.manage");
  const canSections =
    shell.permissions.includes("sections.manage") &&
    (!isHub || !row.visible || !row.ready || canCurate) &&
    !archived;
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <EditorialFeedback command={command} />
      <PageHeader
        eyebrow={`Football Data / ${resourceTitles[detail.resource]}`}
        title={title}
        description="Independent editorial records with stable identities, explicit relationships and retained history."
      >
        <a className="a-button" href={prefix + "/" + detail.resource}>
          Back to directory
        </a>
        {canManage && (
          <>
            <button
              className="a-button"
              onClick={() => setConfirmation(archived ? "restore" : "archive")}
            >
              {archived ? "Restore" : "Archive"}
            </button>
            {archived && (
              <button
                className="a-text-button"
                onClick={() => setConfirmation("delete")}
              >
                Delete unused record
              </button>
            )}
          </>
        )}
      </PageHeader>
      <div className="football-record-summary">
        <Status good={!archived}>
          {archived
            ? "Archived"
            : isHub
              ? row.visible && row.ready
                ? "Ready / visible"
                : "Private / not ready"
              : row.status}
        </Status>
        <span>Version {row.version}</span>
        <small>Independent UUID: {row.id}</small>
      </div>
      <nav
        className="football-detail-nav"
        aria-label="Football record sections"
      >
        <a href="#information">Information</a>
        {"sections" in detail && <a href="#sections">Sections</a>}
        {canCurate && detail.resource !== "seasons" && !archived && (
          <a href="#curation">Primary / featured</a>
        )}
        {"seasons" in detail && (
          <a href="#memberships">Seasons / memberships</a>
        )}
        {"aliases" in detail &&
          shell.permissions.includes("aliases.manage") && (
            <a href="#aliases">Aliases</a>
          )}
      </nav>
      {notice && (
        <p role="status" className="a-alert">
          {notice}
        </p>
      )}
      <section id="information" className="a-panel football-panel">
        <h2>Record information</h2>
        <FootballEntityForm
          key={row.id + ":" + row.version}
          prefix={prefix}
          resource={detail.resource}
          detail={detail}
          classifications={catalog.classifications}
          permissions={shell.permissions}
          onSaved={() => {
            setNotice("Football record saved.");
            router.refresh();
          }}
        />
      </section>
      {detail.seasons && (
        <section id="memberships" className="a-panel football-panel">
          <h2>Seasons and memberships</h2>
          {!detail.seasons.length ? (
            <p>
              No season memberships recorded. Historical membership must be
              entered deliberately.
            </p>
          ) : (
            <Table
              caption="Related competition seasons"
              headings={["Edition", "Status", "Current"]}
            >
              {detail.seasons.map((edition) => (
                <tr key={edition.id}>
                  <td>
                    <a href={prefix + "/seasons/" + edition.id}>
                      {edition.competitionName} / {edition.name}
                    </a>
                  </td>
                  <td>{edition.status}</td>
                  <td>
                    {edition.current ? "Current" : "Historical / planned"}
                  </td>
                </tr>
              ))}
            </Table>
          )}
          <a
            className="a-button"
            href={
              prefix +
              "/seasons?" +
              (detail.resource === "competitions" ? "competition=" : "team=") +
              row.id
            }
          >
            Browse related seasons
          </a>
        </section>
      )}
      {"sections" in detail && (
        <FootballSections
          key={row.id + ":sections:" + row.version}
          prefix={prefix}
          hubId={row.id}
          version={row.version}
          sections={detail.sections ?? []}
          editable={canSections}
        />
      )}
      <>
        {canCurate &&
          detail.resource !== "seasons" &&
          !archived &&
          !("status" in row && row.status === "cancelled") && (
            <FootballCuration
              key={
                row.id +
                ":curation:" +
                row.version +
                ":" +
                (curation.primary?.version ?? 0)
              }
              prefix={prefix}
              {...(detail.resource === "fixtures"
                ? { fixtureId: row.id }
                : { hubId: row.id })}
              version={row.version}
              data={curation}
            />
          )}
      </>
      {"aliases" in detail && shell.permissions.includes("aliases.manage") && (
        <FixtureAliases
          prefix={prefix}
          fixtureId={row.id}
          aliases={detail.aliases ?? []}
          deployment={deployment}
        />
      )}
      <p className="a-muted">
        Public directory pages, live scores and external fixture discovery are
        outside this phase.
      </p>
      {confirmation && (
        <Dialog
          title={
            confirmation === "delete"
              ? "Delete unused archived record?"
              : confirmation === "archive"
                ? "Archive this football record?"
                : "Restore this football record?"
          }
          onClose={() => setConfirmation(null)}
        >
          <p>
            {confirmation === "delete"
              ? "Deletion is permitted only for archived records without historical references. Articles, memberships, published editions, aliases and curation are protected by restrictive foreign keys. Referenced records must remain archived."
              : confirmation === "archive"
                ? "This removes the destination from eligible public discovery while retaining its relationships. Restored hubs remain private until explicitly configured again."
                : "Restore this record for deliberate editing. Historical memberships and identifiers are retained."}
          </p>
          {command.error && <p role="alert">{command.error}</p>}
          <button
            className="a-button primary"
            disabled={command.busy}
            onClick={async () => {
              const value = await command.send("entity-action", {
                resource: detail.resource,
                id: row.id,
                version: row.version,
                action: confirmation,
              });
              if (value) {
                setConfirmation(null);
                if (confirmation === "delete")
                  router.push(prefix + "/" + detail.resource);
                else router.refresh();
              }
            }}
          >
            Confirm {confirmation}
          </button>
        </Dialog>
      )}
    </AdminShell>
  );
}
