import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { defaults, settingsSchema } from "@/lib/publication";
import {
  storedPresentation,
  institutionSchema,
  websiteSchema,
  type WebsiteCommand,
  type Website,
} from "@/lib/website";
import { getSiteConfig } from "@/lib/site-config";
import { requireMutation, requireStaff } from "./identity/guards";
import { audit } from "./identity/schema";
import { editorialDb as db, type EditorialDb } from "./editorial/db";
import { EditorialError, lockActor, permit } from "./editorial/policy";
import {
  publicationSettings,
  websiteDraft,
  websiteEdition,
} from "./editorial/schema";
import {
  websiteIssues,
  websiteReferences,
  type ReferenceKind,
} from "./website-targets";

const scope = "website";
async function readLive(tx: EditorialDb) {
  const [row] = await tx
    .select()
    .from(publicationSettings)
    .where(eq(publicationSettings.key, "public"))
    .limit(1);
  const { pages, ...base } = row
    ? settingsSchema.parse(row.config)
    : defaults(getSiteConfig(process.env).name);
  const website = {
    ...base,
    presentation: storedPresentation(row?.presentation, row?.search),
  };
  return { pages, website, version: row?.version ?? 0 };
}
async function readDraft(tx: EditorialDb, key: string) {
  return (
    await tx
      .select()
      .from(websiteDraft)
      .where(eq(websiteDraft.scope, key))
      .limit(1)
  )[0];
}
function versionConflict() {
  return new EditorialError(
    409,
    "conflict",
    "This website revision changed. Reload the current draft before applying your changes.",
  );
}
export async function websiteWorkspace(headers: Headers, page = 1) {
  await requireStaff(headers, "owners.manage");
  return db.transaction(
    async (tx) => {
      const live = await readLive(tx);
      const drafts = await tx.select().from(websiteDraft).limit(7);
      const current = drafts.find((row) => row.scope === scope);
      const draft = current?.data ? websiteSchema.parse(current.data) : null;
      const lookup = new Map<ReferenceKind, Set<string>>();
      const add = (kind: ReferenceKind, ids: string[]) => {
        const known = lookup.get(kind) ?? new Set<string>();
        ids.forEach((id) => known.add(id));
        lookup.set(kind, known);
      };
      for (const item of [live.website, ...(draft ? [draft] : [])]) {
        const p = item.presentation;
        add(
          "asset",
          [p.logo, p.favicon, p.search?.socialImage].filter((id): id is string => Boolean(id)),
        );
        add("team", p.highlights.teams);
        add("competition", p.highlights.competitions);
        for (const row of p.home ?? [])
          add(
            row.key === "teams"
              ? "team"
              : row.key === "competitions"
                ? "competition"
                : "article",
            row.ids,
          );
        if (p.knowledge) {
          add("guide", p.knowledge.featured.ids);
          add("topic", p.knowledge.topics.ids);
          add("series", p.knowledge.series.ids);
        }
        for (const row of [
          ...(p.menu ?? []).flatMap((item) => [item, ...item.children]),
          ...(p.footer ?? []).flatMap((group) => group.links),
        ])
          if (row.target && row.target.kind !== "route")
            add(row.target.kind, [row.target.value]);
      }
      const labels = Object.fromEntries(
        (
          await Promise.all(
            [...lookup].map(([kind, ids]) =>
              websiteReferences(kind, { ids: [...ids] }, tx),
            ),
          )
        )
          .flat()
          .map((row) => [row.id, row.label]),
      );
      const history = await tx
        .select({
          version: websiteEdition.version,
          publishedAt: websiteEdition.publishedAt,
        })
        .from(websiteEdition)
        .where(eq(websiteEdition.scope, scope))
        .orderBy(desc(websiteEdition.version))
        .limit(11)
        .offset((page - 1) * 10);
      return {
        live: live.website,
        version: live.version,
        draft,
        revision: current?.revision ?? 0,
        labels,
        issues: draft ? await websiteIssues(draft, live.pages, tx) : [],
        history: history.slice(0, 10).map((item) => ({
          ...item,
          publishedAt: item.publishedAt.toISOString(),
        })),
        hasMore: history.length > 10,
        pages: live.pages.map((page) => {
          const saved = drafts.find((row) => row.scope === "page:" + page.key);
          return {
            live: page,
            draft: saved?.data ? institutionSchema.parse(saved.data) : null,
            revision: saved?.revision ?? 0,
            modified: saved?.updatedAt.toISOString() ?? null,
          };
        }),
      };
    },
    { isolationLevel: "repeatable read" },
  );
}
export async function websitePreview(
  headers: Headers,
  revision: number,
  liveOnly: boolean,
) {
  await requireStaff(headers, "owners.manage");
  return db.transaction(
    async (tx) => {
      const live = await readLive(tx);
      const current = liveOnly ? undefined : await readDraft(tx, scope);
      if (!liveOnly && (!current?.data || current.revision !== revision))
        throw versionConflict();
      const { presentation, ...base } = current?.data
        ? websiteSchema.parse(current.data)
        : live.website;
      return {
        config: { ...base, pages: live.pages },
        presentation,
        version: live.version,
      };
    },
    { isolationLevel: "repeatable read" },
  );
}
export async function performWebsiteCommand(
  headers: Headers,
  command: WebsiteCommand,
) {
  const initial = await requireMutation(headers, "owners.manage");
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "owners.manage");
    const pageKey =
      command.action === "save-page"
        ? command.page.key
        : command.action === "publish-page"
          ? command.key
          : null;
    const key = pageKey ? "page:" + pageKey : scope;
    const current = await readDraft(tx, key);
    const revision = current?.revision ?? 0;
    if (revision !== command.revision) throw versionConflict();
    const live = await readLive(tx);
    let next: Website | ReturnType<typeof institutionSchema.parse> | null =
      null;
    let version = live.version;
    let changedKeys: string[] = [];
    if (command.action === "save") next = command.draft;
    else if (command.action === "save-page") next = command.page;
    else if (command.action === "restore") {
      const [record] = await tx
        .select({ data: websiteEdition.data })
        .from(websiteEdition)
        .where(
          and(
            eq(websiteEdition.scope, scope),
            eq(websiteEdition.version, command.version),
          ),
        )
        .limit(1);
      if (!record)
        throw new EditorialError(
          404,
          "edition",
          "This website edition is unavailable.",
        );
      next = websiteSchema.parse(record.data);
    } else if (command.action === "publish") {
      if (!current?.data || command.live !== live.version)
        throw versionConflict();
      const draft = websiteSchema.parse(current.data);
      const issues = await websiteIssues(draft, live.pages, tx);
      if (issues.length)
        throw new EditorialError(422, "references", issues.join(" "));
      changedKeys = Object.keys(draft).filter(
        (key) =>
          JSON.stringify(draft[key as keyof Website]) !==
          JSON.stringify(live.website[key as keyof Website]),
      );
      if (!changedKeys.length)
        throw new EditorialError(
          422,
          "unchanged",
          "There are no website changes to publish.",
        );
      const { presentation, ...base } = draft;
      version++;
      const snapshot = {
        key: scope,
        version: live.version,
        data: live.website,
      };
      await tx
        .insert(websiteEdition)
        .values({
          scope: snapshot.key,
          version: snapshot.version,
          data: snapshot.data,
        })
        .onConflictDoNothing();
      await tx
        .insert(websiteEdition)
        .values({ scope, version, data: draft, actorId: actor.user.id });
      await storeLive(
        tx,
        version,
        { ...base, pages: live.pages },
        presentation,
      );
    } else if (command.action === "publish-page") {
      if (!current?.data) throw versionConflict();
      const page = institutionSchema.parse(current.data);
      if (page.key !== command.key) throw versionConflict();
      if (page.enabled && page.body.length < 20)
        throw new EditorialError(
          422,
          "body",
          "Add at least 20 characters of approved page text before publishing.",
        );
      const { presentation, ...base } = live.website;
      await tx.insert(websiteEdition).values({
        scope: key,
        version: revision,
        data: page,
        actorId: actor.user.id,
      });
      await storeLive(
        tx,
        version,
        {
          ...base,
          pages: live.pages.map((item) =>
            item.key === page.key ? page : item,
          ),
        },
        presentation,
      );
    }
    const values = {
      revision: revision + 1,
      data: next,
      actorId: actor.user.id,
      updatedAt: new Date(),
    };
    await tx
      .insert(websiteDraft)
      .values({ scope: key, ...values })
      .onConflictDoUpdate({ target: websiteDraft.scope, set: values });
    await tx.insert(audit).values({
      id: crypto.randomUUID(),
      actorId: actor.user.id,
      event: "site." + command.action,
      metadata: {
        scope: key,
        revision: values.revision,
        previousLive: live.version,
        version,
        changedKeys: changedKeys.join(","),
      },
    });
    return { ok: true, revision: values.revision, version };
  });
}
async function storeLive(
  tx: EditorialDb,
  version: number,
  config: ReturnType<typeof settingsSchema.parse>,
  presentation: Website["presentation"],
) {
  const { search, ...compatiblePresentation } = presentation;
  const values = {
    version,
    config: settingsSchema.parse(config),
    presentation: compatiblePresentation,
    search: search ?? null,
    updatedAt: new Date(),
  };
  await tx
    .insert(publicationSettings)
    .values({ key: "public", ...values })
    .onConflictDoUpdate({ target: publicationSettings.key, set: values });
}
