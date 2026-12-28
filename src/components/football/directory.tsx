"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "../admin/shell";
import {
  PageHeader,
  Table,
  Pagination,
  EmptyState,
  Dialog,
  SearchField,
  Status,
} from "../admin/primitives";
import { useEditorialCommand } from "../editorial/commands";
import { EditorialFeedback, pageHref } from "../editorial/shared";
import { EntitySelector } from "../editorial/entity-selector";
import { FootballEntityForm } from "./entity-form";
import {
  managementPermission,
  resourceTitles,
  type DirectoryData,
  type ShellProps,
} from "./types";
export function FootballDirectory({
  data,
  shell,
  name,
  prefix,
  authPath,
}: { data: DirectoryData } & ShellProps) {
  const router = useRouter(),
    command = useEditorialCommand(prefix, "football");
  const [creating, setCreating] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    id: string;
    version: number;
    action: "archive" | "restore" | "delete";
  } | null>(null);
  const [competition, setCompetition] = useState(
      data.query.competition ? [data.query.competition] : [],
    ),
    [team, setTeam] = useState(data.query.team ? [data.query.team] : []);
  const canManage = shell.permissions.includes(
    managementPermission[data.resource],
  );
  const singular =
    data.resource === "competitions"
      ? "competition"
      : data.resource === "teams"
        ? "team"
        : data.resource === "seasons"
          ? "season"
          : "fixture";
  const kind = data.resource === "competitions" ? "competition" : "team";
  return (
    <AdminShell data={shell} name={name} prefix={prefix} authPath={authPath}>
      <EditorialFeedback command={command} />
      <PageHeader
        eyebrow="Football Data"
        title={resourceTitles[data.resource]}
        description={
          data.resource === "competitions"
            ? "One competition model for leagues, cups and tournaments. Original editorial records, independent of providers."
            : data.resource === "teams"
              ? "Club and national-team profiles with season-specific memberships and independently configured hubs."
              : data.resource === "seasons"
                ? "Competition editions and historical participating teams. Current membership never rewrites past seasons."
                : "Stable independent match identities. Kickoffs and lifecycle states are maintained manually."
        }
      >
        {canManage && (
          <button
            className="a-button primary"
            onClick={() => setCreating(true)}
          >
            Create {singular}
          </button>
        )}
      </PageHeader>
      <form className="a-filters football-filters" method="get">
        <SearchField
          value={data.query.q}
          placeholder={`Search ${data.resource}`}
        />
        <label>
          <span className="sr-only">Football status filter</span>
          <select name="status" defaultValue={data.query.status}>
            <option value="nonarchived">Nonarchived records</option>
            {(data.resource === "fixtures"
              ? ["upcoming", "live", "completed", "postponed", "cancelled"]
              : data.resource === "seasons"
                ? ["upcoming", "active", "completed"]
                : []
            ).map((status) => (
              <option key={status}>{status}</option>
            ))}
            <option value="archived">Archived</option>
            <option value="all">All records</option>
          </select>
        </label>
        {["competitions", "teams"].includes(data.resource) && (
          <label>
            <span className="sr-only">Football classification filter</span>
            <select
              name="classification"
              defaultValue={data.query.classification}
            >
              <option value="">All classifications</option>
              {data.classifications
                .filter((c) => c.kind === kind)
                .map((c) => (
                  <option value={c.key} key={c.key}>
                    {c.label}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          <span className="sr-only">Sort football records</span>
          <select name="sort" defaultValue={data.query.sort}>
            <option value="updated">Recently updated</option>
            <option value="oldest">Oldest update</option>
            {data.resource === "fixtures" ? (
              <option value="kickoff">Kickoff</option>
            ) : (
              <option value="name">Name A–Z</option>
            )}
          </select>
        </label>
        {["seasons", "fixtures"].includes(data.resource) && (
          <>
            <input
              type="hidden"
              name="competition"
              value={competition[0] ?? ""}
            />
            <EntitySelector
              label="Filter by competition"
              kind="competition"
              prefix={prefix}
              selected={competition}
              known={[]}
              onChange={(ids) => setCompetition(ids.slice(-1))}
            />
          </>
        )}
        {["fixtures", "seasons"].includes(data.resource) && (
          <>
            <input type="hidden" name="team" value={team[0] ?? ""} />
            <EntitySelector
              label="Filter by team"
              kind="team"
              prefix={prefix}
              selected={team}
              known={[]}
              onChange={(ids) => setTeam(ids.slice(-1))}
            />
          </>
        )}
        <button className="a-button">Apply football filters</button>
        <a className="a-text-button" href={prefix + "/" + data.resource}>
          Reset
        </a>
      </form>
      <section className="a-panel directory-panel">
        {!data.rows.length ? (
          <EmptyState title={`No ${data.resource} match these filters.`}>
            Create verified editorial records deliberately. No factual
            competitions, teams or fixtures are seeded automatically.
          </EmptyState>
        ) : (
          <Table
            caption={resourceTitles[data.resource] + " directory"}
            headings={[
              "Record",
              "Classification / relationships",
              "State",
              "Updated (UTC)",
              "Actions",
            ]}
          >
            {data.rows.map((row) => {
              const archived =
                "archivedAt" in row
                  ? Boolean(row.archivedAt)
                  : row.status === "archived";
              return (
                <tr key={row.id}>
                  <td>
                    <a
                      className="person-name"
                      href={prefix + "/" + data.resource + "/" + row.id}
                    >
                      {row.name}
                    </a>
                    <small>{row.slug}</small>
                  </td>
                  <td>
                    {"classification" in row ? (
                      <>
                        {row.classification}
                        <small>{row.region || "No region recorded"}</small>
                      </>
                    ) : (
                      <>
                        {row.competition}
                        {"current" in row && row.current && (
                          <small>Current edition</small>
                        )}
                        {"kickoff" in row && (
                          <small>
                            {new Date(row.kickoff)
                              .toISOString()
                              .replace("T", " ")
                              .slice(0, 16)}{" "}
                            UTC
                          </small>
                        )}
                      </>
                    )}
                  </td>
                  <td>
                    <Status
                      good={
                        "ready" in row ? row.ready : row.status === "completed"
                      }
                    >
                      {row.status}
                    </Status>
                  </td>
                  <td>
                    {new Intl.DateTimeFormat("en-GB", {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    }).format(new Date(row.updatedAt))}
                  </td>
                  <td>
                    <div className="football-row-actions">
                      <a
                        className="a-button"
                        href={prefix + "/" + data.resource + "/" + row.id}
                      >
                        {canManage ? "Manage" : "View"}
                      </a>
                      {canManage && (
                        <>
                          <button
                            className="a-button"
                            onClick={() =>
                              setConfirmation({
                                id: row.id,
                                version: row.version,
                                action: archived ? "restore" : "archive",
                              })
                            }
                          >
                            {archived ? "Restore" : "Archive"}
                          </button>
                          {archived && (
                            <button
                              className="a-text-button"
                              onClick={() =>
                                setConfirmation({
                                  id: row.id,
                                  version: row.version,
                                  action: "delete",
                                })
                              }
                            >
                              Delete unused record
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
        <Pagination
          page={data.query.page}
          total={data.total}
          size={20}
          href={(page) => pageHref(prefix, data.resource, data.query, page)}
        />
      </section>
      {creating && (
        <Dialog title={`Create ${singular}`} onClose={() => setCreating(false)}>
          <FootballEntityForm
            prefix={prefix}
            resource={data.resource}
            classifications={data.classifications}
            permissions={shell.permissions}
            onSaved={(id) => {
              setCreating(false);
              router.push(prefix + "/" + data.resource + "/" + id);
              router.refresh();
            }}
          />
        </Dialog>
      )}
      {confirmation && (
        <Dialog
          title={
            confirmation.action === "delete"
              ? "Delete an unused archived record?"
              : confirmation.action === "archive"
                ? "Archive football record?"
                : "Restore football record?"
          }
          onClose={() => setConfirmation(null)}
        >
          <p>
            {confirmation.action === "delete"
              ? "Only an unused, archived record can be deleted. Historical memberships, article revisions, publications, aliases and curation references prevent deletion; no article content will be cascaded away."
              : confirmation.action === "archive"
                ? "This hides the destination from eligible public discovery and preserves all historical relationships. Restoring a hub keeps it private until visibility/readiness are explicitly configured again."
                : "Restore this retained record for deliberate editing. A restored hub is private until explicitly made ready and visible."}
          </p>
          {command.error && <p role="alert">{command.error}</p>}
          <button
            className="a-button primary"
            disabled={command.busy}
            onClick={async () => {
              const result = await command.send("entity-action", {
                resource: data.resource,
                ...confirmation,
              });
              if (result) setConfirmation(null);
            }}
          >
            Confirm {confirmation.action}
          </button>
        </Dialog>
      )}
    </AdminShell>
  );
}
