import assert from "node:assert/strict";
import { test, after } from "node:test";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { eq, sql } from "drizzle-orm";
import { getPool } from "../../src/server/database";
import { getAuth } from "../../src/server/identity/auth";
import {
  bootstrapOwner,
  createInvitation,
  acceptInvitation,
} from "../../src/server/identity/staff";
import { CookieJar, emailText, fragmentToken, totp } from "../helpers/identity";
import { editorialDb as db } from "../../src/server/editorial/db";
import { seedEditorial } from "../../src/server/editorial/seeds";
import {
  collectionAction,
  saveCollection,
} from "../../src/server/editorial/collections";
import {
  educationCategories,
  guides,
  learningCollections,
  learningIdentity,
  learningScope,
  latestLearningGuides,
  seriesCovers,
  seriesPage,
} from "../../src/server/editorial/knowledge";
import { seedFootball } from "../../src/server/football/seeds";
import { collection, author } from "../../src/server/editorial/schema";
import {
  hub,
  season,
  membership,
  fixture,
  hubSection,
  primarySelection,
} from "../../src/server/football/schema";
import {
  saveHub,
  saveSeason,
  saveFixture,
  archiveEntity,
  footballDirectory,
  entityDetail,
} from "../../src/server/football/entities";
import {
  saveSections,
  savePrimary,
  saveFeatured,
  saveAlias,
} from "../../src/server/football/curation";
import {
  placementPreview,
  sectionOptions,
  aliasHistory,
  footballSuggestions,
} from "../../src/server/football/queries";
import {
  competitionDirectory,
  leagueDirectory,
  teamDirectory,
  seasonInformation,
  hubArticles,
  primaryAbout,
  primaryPreMatchAnalysis,
  featuredArticles,
  fixtureArticles,
} from "../../src/server/football/published";
import { saveArticle, readArticle } from "../../src/server/editorial/articles";
import {
  workflowDetails,
  workflowMutation,
} from "../../src/server/editorial/workflow";
import { publishedContent } from "../../src/server/editorial/published";
import {
  browseEntities,
  competitionMembers,
  discoveryHub,
  hubHighlights,
  leadCoverage,
  publicSeasons,
  teamMemberships,
} from "../../src/server/football/discovery";
import {
  readingFixture,
  readingSeries,
  relatedReading,
} from "../../src/server/editorial/reading";
import {
  claimPublication,
  executePublication,
} from "../../src/server/editorial/worker";
import { localDateTime } from "../../src/lib/editorial/workflow";
import { articleInput } from "../../src/lib/editorial/content";
import { publishingJob } from "../../src/server/editorial/workflow-schema";
import {
  emptyFootball,
  type FootballInput,
} from "../../src/lib/football/contracts";
import {
  GET,
  POST,
  OPTIONS,
} from "../../src/app/admin/api/football/[...operation]/route";

if (
  process.env.DEPLOYMENT_ENV !== "test" ||
  !process.env.POSTGRES_DB?.startsWith("identity_spec_")
)
  throw new Error("Fresh isolated database required");
after(async () => {
  await getPool().end();
});
const auth = getAuth(),
  password = "Test-only-" + randomUUID();
const headers = (jar?: CookieJar) =>
  new Headers({
    host: "admin.identity.test",
    "x-forwarded-host": "admin.identity.test",
    "x-forwarded-proto": "https",
    "x-internal-proxy-key": process.env.TRUSTED_PROXY_TOKEN!,
    origin: "https://admin.identity.test",
    "x-identity-path": "/api/football/hub-save",
    cookie: jar?.header ?? "",
  });
async function enroll(role: string) {
  const email = `football-${randomUUID()}@identity.test`;
  if (role === "owner")
    await bootstrapOwner({ email, name: "Synthetic football owner", password });
  else {
    await createInvitation(email, [role], null);
    await acceptInvitation({
      token: fragmentToken(
        await emailText(email, "Your editorial studio invitation"),
      ),
      name: "Synthetic " + role,
      password,
    });
  }
  await auth.api.verifyEmail({
    query: {
      token: fragmentToken(await emailText(email, "Verify your staff email")),
    },
  });
  const jar = new CookieJar();
  jar.absorb(
    await auth.api.signInEmail({
      body: { email, password },
      headers: headers(),
      asResponse: true,
    }),
  );
  const response = await auth.api.enableTwoFactor({
    body: { password },
    headers: headers(jar),
    asResponse: true,
  });
  jar.absorb(response);
  const secret = new URL((await response.json()).totpURI).searchParams.get(
    "secret",
  )!;
  const verified = await auth.api.verifyTOTP({
    body: { code: totp(secret), trustDevice: false },
    headers: headers(jar),
    asResponse: true,
  });
  assert.equal(verified.status, 200);
  jar.absorb(verified);
  return jar;
}

test("football entity, revision, curation and host boundaries", async (t) => {
  let owner: CookieJar, writer: CookieJar, editor: CookieJar;
  let comp: string,
    cup: string,
    home: string,
    away: string,
    outsider: string,
    edition: string,
    match: string,
    categoryId: string,
    authorId: string;
  let story: string, replacement: string;
  const assoc = (
    id: string,
    sections: FootballInput["competitions"][number]["sections"] = [
      "about",
      "news",
    ],
  ): FootballInput["competitions"][number] => ({
    id,
    sections,
    mode: "manual",
    primaryAbout: sections.includes("about"),
    featured: true,
  });
  async function makeHub(
    kind: "competition" | "team",
    name: string,
    classification: string,
  ) {
    return (
      await saveHub(headers(owner), {
        id: null,
        version: 0,
        data: {
          kind,
          name,
          classification,
          slug: name.toLowerCase().replaceAll(" ", "-"),
          visible: true,
          ready: true,
          overview: "Original synthetic test overview; not factual seed data.",
        },
      })
    ).id;
  }
  async function act(
    id: string,
    action: string,
    extra: Record<string, unknown> = {},
  ) {
    const state = await workflowDetails(headers(owner), id);
    return workflowMutation(headers(owner), {
      articleId: id,
      articleVersion: state.articleVersion,
      workflowVersion: state.version,
      action,
      ...extra,
    });
  }
  async function make(
    title: string,
    football = emptyFootball(),
    jar = owner,
    series: { id: string; position: number }[] = [],
    learning?: { categoryId: string; topicIds: string[] },
  ) {
    return saveArticle(
      headers(jar),
      null,
      articleInput.parse({
        title,
        slug: title.toLowerCase().replaceAll(" ", "-"),
        categoryId,
        football,
        series,
        ...learning,
        authors: [{ id: authorId, contribution: "Written by" }],
        body: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Independent synthetic reporting for isolated tests.",
                },
              ],
            },
          ],
        },
      }),
      null,
    );
  }
  async function hubVersion(id: string) {
    return (await entityDetail(headers(owner), "competitions", id)).row.version;
  }
  async function setSection(enabled: boolean, confirmAffected = true) {
    const detail = await entityDetail(headers(owner), "competitions", comp);
    return saveSections(headers(owner), {
      hubId: comp,
      version: detail.row.version,
      confirmAffected,
      sections: detail
        .sections!.map((s) => ({
          key: s.key,
          label: s.label,
          description: s.description,
          enabled: s.key === "about" ? enabled : s.enabled,
        }))
        .reverse(),
    });
  }
  await t.test(
    "idempotent audited definitions seed no factual entities",
    async () => {
      await seedEditorial();
      await seedFootball();
      await seedFootball();
      assert.equal((await db.select().from(hub)).length, 0);
      owner = await enroll("owner");
      writer = await enroll("writer");
      editor = await enroll("editor");
      [{ id: categoryId }] = await db
        .select({ id: collection.id })
        .from(collection)
        .where(eq(collection.kind, "category"))
        .limit(1);
      authorId = randomUUID();
      await db.insert(author).values({
        id: authorId,
        name: "Synthetic reporter",
        slug: "synthetic-reporter",
      });
      const counts = await db.execute<{
        classifications: number;
        sections: number;
        permissions: number;
      }>(
        sql`SELECT (SELECT count(*)::int FROM football_classification) AS classifications,(SELECT count(*)::int FROM football_section_definition) AS sections,(SELECT count(*)::int FROM staff_permission) AS permissions`,
      );
      assert.deepEqual(counts.rows[0], {
        classifications: 9,
        sections: 19,
        permissions: 52,
      });
    },
  );
  await t.test(
    "unified leagues, teams, slug reservations and stale writes",
    async () => {
      comp = await makeHub(
        "competition",
        "Synthetic League",
        "domestic-league",
      );
      cup = await makeHub("competition", "Synthetic Cup", "domestic-cup");
      home = await makeHub("team", "Synthetic Home", "club");
      away = await makeHub("team", "Synthetic Away", "national");
      outsider = await makeHub("team", "Synthetic Outsider", "club");
      assert.equal((await leagueDirectory()).items.length, 1);
      assert.equal((await competitionDirectory()).items.length, 2);
      assert.equal((await teamDirectory()).items.length, 3);
      await assert.rejects(
        makeHub("competition", "Synthetic League", "domestic-league"),
      );
      await assert.rejects(
        saveHub(headers(owner), {
          id: comp,
          version: 0,
          data: {
            kind: "competition",
            name: "Stale",
            classification: "domestic-league",
            slug: "stale",
          },
        }),
      );
      await assert.rejects(
        saveHub(headers(writer), {
          id: null,
          version: 0,
          data: {
            kind: "team",
            name: "Forbidden",
            slug: "forbidden",
            classification: "club",
          },
        }),
      );
    },
  );
  await t.test(
    "season memberships are historical and span multiple competitions",
    async () => {
      edition = (
        await saveSeason(headers(owner), {
          id: null,
          version: 0,
          data: {
            competitionId: comp,
            name: "Synthetic edition",
            key: "synthetic-edition",
            status: "active",
            current: true,
            teamIds: [home, away],
          },
        })
      ).id;
      await saveSeason(headers(owner), {
        id: null,
        version: 0,
        data: {
          competitionId: cup,
          name: "Synthetic cup edition",
          key: "synthetic-cup-edition",
          status: "upcoming",
          current: true,
          teamIds: [home, away],
        },
      });
      assert.equal(
        (await footballDirectory(headers(owner), "seasons", { team: home }))
          .total,
        2,
      );
      assert.equal((await seasonInformation(edition))?.teams.length, 2);
      assert.equal(
        (
          await footballSuggestions(headers(owner), {
            kind: "season",
            q: "Synthetic League / Synthetic edition",
          })
        )[0].id,
        edition,
      );
      await assert.rejects(
        saveSeason(headers(owner), {
          id: edition,
          version: 1,
          data: {
            competitionId: cup,
            name: "Moved",
            key: "moved",
            status: "active",
            current: true,
            teamIds: [home, away],
          },
        }),
      );
    },
  );
  const fixtureData = () => ({
    competitionId: comp,
    seasonId: edition,
    homeId: home,
    awayId: away,
    localTime: "2027-01-15T18:00",
    timeZone: "Europe/London",
    status: "upcoming",
    membershipPolicy: "strict",
  });
  await t.test(
    "fixture relationship, lifecycle and timezone validation preserve UUID on reschedule",
    async () => {
      await assert.rejects(
        saveFixture(headers(owner), {
          id: null,
          version: 0,
          data: { ...fixtureData(), awayId: home },
        }),
      );
      await assert.rejects(
        saveFixture(headers(owner), {
          id: null,
          version: 0,
          data: { ...fixtureData(), awayId: outsider },
        }),
      );
      await assert.rejects(
        saveFixture(headers(owner), {
          id: null,
          version: 0,
          data: { ...fixtureData(), competitionId: cup },
        }),
      );
      const created = await saveFixture(headers(owner), {
        id: null,
        version: 0,
        data: fixtureData(),
      });
      match = created.id;
      const updated = await saveFixture(headers(owner), {
        id: match,
        version: 1,
        data: {
          ...fixtureData(),
          localTime: "2027-01-16T18:00",
          status: "postponed",
        },
      });
      assert.equal(updated.id, match);
      await assert.rejects(
        saveSeason(headers(owner), {
          id: edition,
          version: 1,
          data: {
            competitionId: comp,
            name: "Synthetic edition",
            key: "synthetic-edition",
            status: "active",
            current: true,
            teamIds: [home],
            confirmMembershipChanges: true,
          },
        }),
      );
      assert.equal(
        (
          await db
            .select()
            .from(membership)
            .where(eq(membership.seasonId, edition))
        ).length,
        2,
      );
    },
  );
  await t.test(
    "verified fixture exceptions require separate authority but retain unchanged verification",
    async () => {
      const data = {
        ...fixtureData(),
        awayId: outsider,
        membershipPolicy: "verified-exception",
        membershipReason:
          "Explicit synthetic exceptional fixture verification.",
      };
      await assert.rejects(
        saveFixture(headers(editor), { id: null, version: 0, data }),
      );
      const match = await saveFixture(headers(owner), {
        id: null,
        version: 0,
        data,
      });
      assert.equal(
        (
          await saveFixture(headers(editor), {
            id: match.id,
            version: 1,
            data: { ...data, localTime: "2027-01-17T18:00" },
          })
        ).id,
        match.id,
      );
      await assert.rejects(
        saveFixture(headers(editor), {
          id: match.id,
          version: 2,
          data: {
            ...data,
            membershipReason:
              "Changed verification requires privileged review.",
          },
        }),
      );
    },
  );
  await t.test(
    "independent multi-hub sections, suggestions, preview and publication",
    async () => {
      const options = await sectionOptions(headers(owner), {
        categoryId,
        ids: [comp, home],
      });
      assert(options.every((o) => o.requiresConfirmation));
      const draft = await make("Synthetic association story", {
        competitions: [assoc(comp), assoc(cup, ["match-analysis"])],
        teams: [assoc(home), assoc(away, ["news"])],
        fixtures: [
          { id: match, type: "pre-match-analysis", primaryAnalysis: true },
        ],
      });
      story = draft.id;
      assert.equal((await hubArticles(comp)).items.length, 0);
      const preview = await placementPreview(headers(owner), {
        id: story,
        article: (await readArticle(headers(owner), story)).snapshot,
      });
      assert.equal(preview.proposed.competitions.length, 2);
      assert.equal(preview.currentPublished, null);
      assert.equal(preview.blockers.length, 0);
      await act(story, "publish");
      assert.equal(
        (await hubArticles(comp, { mode: "combined" })).items.length,
        1,
      );
      assert.equal(
        (await hubArticles(cup, { section: "news" })).items.length,
        0,
      );
      assert.equal((await fixtureArticles(match)).items.length, 1);
      assert(
        !JSON.stringify((await publishedContent({ id: story }))[0]).includes(
          "primaryAnalysis",
        ),
      );
    },
  );
  await t.test(
    "article context and related reading use visible published fixture relationships",
    async () => {
      const [lead] = await publishedContent({ id: story });
      const context = await readingFixture(lead);
      assert(context);
      assert.equal(context.id, match);
      assert.equal(context.type, "pre-match-analysis");
      assert(
        context.home.name && context.away.name && context.competition.slug,
      );
      assert.equal(
        await readingFixture({ ...lead, football: undefined }),
        null,
      );
      assert.equal(
        await readingFixture({
          ...lead,
          football: {
            teams: [],
            competitions: [],
            fixtures: [{ id: randomUUID(), type: "pre-match-analysis" }],
          },
        }),
        null,
      );
      const companion = await make("Synthetic companion match reading", {
        ...emptyFootball(),
        fixtures: [
          { id: match, type: "post-match-analysis", primaryAnalysis: false },
        ],
      });
      assert(
        !(await relatedReading(lead, [], new Date())).some(
          (item) => item.id === companion.id,
        ),
      );
      await act(companion.id, "publish");
      const [edition] = await publishedContent({ id: companion.id });
      assert.equal(
        (await readingFixture(edition))?.type,
        "post-match-analysis",
      );
      assert.equal(
        (await relatedReading(lead, [], new Date()))[0]?.id,
        companion.id,
      );
      await act(companion.id, "unpublish");
      assert(
        !(await relatedReading(lead, [], new Date())).some(
          (item) => item.id === companion.id,
        ),
      );
    },
  );
  await t.test(
    "series navigation skips unpublished lessons and removes withdrawn neighbors",
    async () => {
      const id = randomUUID();
      await db.insert(collection).values({
        id,
        slug: "synthetic-reading-series",
        name: "Synthetic reading series",
        normalizedName: "synthetic reading series",
        kind: "series",
      });
      const first = await make(
        "Synthetic lesson Opening",
        emptyFootball(),
        owner,
        [{ id, position: 1 }],
      );
      const privateLesson = await make(
        "Synthetic lesson Private",
        emptyFootball(),
        owner,
        [{ id, position: 2 }],
      );
      const third = await make(
        "Synthetic lesson Closing",
        emptyFootball(),
        owner,
        [{ id, position: 3 }],
      );
      await act(third.id, "publish");
      await act(first.id, "publish");
      const [edition] = await publishedContent({ id: first.id });
      const next = await readingSeries(edition, new Date());
      assert.equal(next?.previous, undefined);
      assert.equal(next?.next?.title, "Synthetic lesson Closing");
      assert.equal(next?.lessons.length, 2);
      assert(!next?.lessons.some((lesson) => lesson.slug.includes("private")));
      assert.equal(
        (await publishedContent({ id: privateLesson.id })).length,
        0,
      );
      await act(third.id, "unpublish");
      const solo = await readingSeries(edition, new Date());
      assert.equal(solo?.lessons.length, 1);
      assert.equal(solo?.previous, undefined);
      assert.equal(solo?.next, undefined);
      await act(first.id, "unpublish");
    },
  );
  await t.test(
    "learning collections use current approved membership, scope search and share series order",
    async () => {
      const categories = await educationCategories();
      assert.equal(categories.length, 4);
      const [explained, tactics] = [categories[0], categories[2]];
      const { id: topic } = await saveCollection(headers(owner), null, {
        kind: "topic",
        name: "Espaço e formação",
        slug: "espaco-e-formacao",
      });
      const { id: pendingTopic } = await saveCollection(headers(owner), null, {
        kind: "topic",
        name: "Isolated unpublished subject",
        slug: "unpublished-subject",
      });
      const { id: series } = await saveCollection(headers(owner), null, {
        kind: "series",
        name: "Synthetic learning sequence",
        slug: "synthetic-learning-sequence",
      });
      assert.equal(await learningIdentity("topic", "espaco-e-formacao"), null);
      assert.equal(
        await learningIdentity("series", "synthetic-learning-sequence"),
        null,
      );
      const members = [];
      for (let index = 0; index < 8; index++) {
        const draft = await make(
          "Synthetic Learning Member " + index,
          index === 0
            ? { ...emptyFootball(), competitions: [assoc(comp, ["about"])] }
            : emptyFootball(),
          owner,
          [{ id: series, position: (index + 1) * 10 }],
          {
            categoryId: index % 2 ? tactics.id : explained.id,
            topicIds: [topic],
          },
        );
        members.push(draft.id);
      }
      for (const index of [7, 6, 5, 4, 3, 2, 0])
        await act(members[index], "publish");
      const pageOne = await seriesPage(series, 1);
      const pageTwo = await seriesPage(series, 2);
      assert.deepEqual(
        pageOne.items.map((entry) => entry.title.at(-1)),
        ["0", "2", "3", "4", "5", "6"],
      );
      assert.equal(pageOne.more, true);
      assert.equal(pageTwo.first?.slug, pageOne.first?.slug);
      assert.equal(pageTwo.items[0]?.title.at(-1), "7");
      assert.equal(
        (await seriesCovers([series])).get(series)?.slug,
        pageOne.first?.slug,
      );
      assert.equal((await seriesPage(series, 1000)).items.length, 0);
      assert.equal((await guides(learningScope.topic(topic))).items.length, 7);
      assert.equal(
        (await guides(learningScope.category(tactics.id), { q: "Member 0" }))
          .items.length,
        0,
      );
      assert.equal(
        (await guides(learningScope.topic(topic), { q: "Member 0" })).items
          .length,
        1,
      );
      assert.equal(
        (await guides(learningScope.topic(topic), { q: "<script>" })).items
          .length,
        0,
      );
      assert.equal(
        (await learningCollections("topic", { q: "Espaço" })).items[0]?.id,
        topic,
      );
      assert.equal(
        (await learningCollections("topic", { q: "%" })).items.length,
        0,
      );
      const curated = await latestLearningGuides([
        "synthetic-learning-member-1",
        "synthetic-learning-member-2",
      ]);
      assert.equal(curated.curated, true);
      assert.deepEqual(
        curated.items.map((entry) => entry.title.at(-1)),
        ["2"],
      );
      const [edition] = await publishedContent({ id: members[2] });
      const reading = await readingSeries(edition, new Date());
      assert.equal(reading?.previous?.slug, pageOne.items[0].slug);
      assert.equal(reading?.next?.slug, pageOne.items[2].slug);
      const working = await readArticle(headers(owner), members[2]);
      await saveArticle(
        headers(owner),
        members[2],
        {
          ...working.snapshot,
          topicIds: [pendingTopic],
          series: [{ id: series, position: 1 }],
        },
        working.version,
      );
      assert.equal(
        await learningIdentity("topic", "unpublished-subject"),
        null,
      );
      assert.equal((await seriesPage(series, 1)).first?.title.at(-1), "0");
      await act(members[2], "publish");
      assert.equal((await seriesPage(series, 1)).first?.title.at(-1), "2");
      assert.equal(
        (await learningIdentity("topic", "unpublished-subject"))?.id,
        pendingTopic,
      );
      await act(members[2], "unpublish");
      assert.equal(
        await learningIdentity("topic", "unpublished-subject"),
        null,
      );
      assert.equal((await seriesPage(series, 1)).first?.title.at(-1), "0");
      await saveCollection(headers(owner), series, {
        kind: "series",
        name: "Renamed reading sequence",
        slug: "renamed-sequence",
      });
      assert.equal(
        (await learningIdentity("series", "synthetic-learning-sequence"))?.slug,
        "renamed-sequence",
      );
      const [last] = await publishedContent({ id: members[7] });
      assert.equal((await readingSeries(last, new Date()))?.next, undefined);
      await collectionAction(headers(owner), {
        kind: "series",
        action: "archive",
        ids: [series],
      });
      assert.equal(await learningIdentity("series", "renamed-sequence"), null);
      assert.equal(await readingSeries(last, new Date()), null);
      await saveCollection(headers(owner), explained.id, {
        kind: "category",
        name: "Understanding Football",
        slug: "understanding-football",
      });
      assert.equal(
        (await educationCategories())[0].href,
        "/football-explained",
      );
      assert.equal(
        (await educationCategories())[0].name,
        "Understanding Football",
      );
      await saveCollection(headers(owner), explained.id, {
        kind: "category",
        name: explained.name,
        slug: explained.slug,
        description: explained.description,
      });
    },
  );
  await t.test(
    "working associations cannot mutate published destinations or leak drafts",
    async () => {
      const original = (await publishedContent({ id: story }))[0];
      const working = await readArticle(headers(owner), story);
      await saveArticle(
        headers(owner),
        story,
        {
          ...working.snapshot,
          football: {
            ...working.snapshot.football,
            competitions: [assoc(comp, ["about"])],
          },
        },
        working.version,
      );
      assert.deepEqual((await publishedContent({ id: story }))[0], original);
      assert.equal((await hubArticles(cup)).items.length, 1);
      const preview = await placementPreview(headers(owner), {
        id: story,
        article: (await readArticle(headers(owner), story)).snapshot,
      });
      assert(preview.removed.some((k) => k.includes(cup)));
      assert.equal(preview.currentPublished?.football.competitions.length, 2);
    },
  );
  await t.test(
    "writers associate their own drafts without gaining curation or other-article access",
    async () => {
      const draft = await make(
        "Synthetic writer placement",
        { competitions: [assoc(comp, ["news"])], teams: [], fixtures: [] },
        writer,
      );
      assert.equal(
        (await readArticle(headers(writer), draft.id)).snapshot.football
          .competitions[0].id,
        comp,
      );
      await assert.rejects(
        saveFeatured(headers(writer), {
          hubId: comp,
          version: await hubVersion(comp),
          articleIds: [draft.id],
        }),
      );
      assert.equal((await publishedContent({ id: draft.id })).length, 0);
      await assert.rejects(hubArticles(comp, { page: 1001 }));
    },
  );
  await t.test(
    "primary About and pre-match selection enforce type and optimistic concurrency",
    async () => {
      const working = await readArticle(headers(owner), story);
      await savePrimary(headers(owner), {
        hubId: comp,
        articleId: story,
        articleVersion: working.version,
        version: 0,
      });
      await savePrimary(headers(owner), {
        fixtureId: match,
        articleId: story,
        articleVersion: working.version,
        version: 0,
      });
      assert.equal((await primaryAbout(comp))?.id, story);
      assert.equal((await primaryPreMatchAnalysis(match))?.id, story);
      await assert.rejects(
        savePrimary(headers(owner), {
          hubId: comp,
          articleId: null,
          version: 0,
          confirmReplacement: true,
        }),
      );
      const candidate = await make("Synthetic replacement", {
        competitions: [assoc(comp)],
        teams: [],
        fixtures: [{ id: match, type: "match-report", primaryAnalysis: false }],
      });
      replacement = candidate.id;
      await assert.rejects(
        savePrimary(headers(owner), {
          fixtureId: match,
          articleId: replacement,
          articleVersion: candidate.version,
          version: 1,
          confirmReplacement: true,
        }),
      );
      await assert.rejects(
        savePrimary(headers(owner), {
          hubId: comp,
          articleId: replacement,
          articleVersion: candidate.version,
          version: 1,
        }),
      );
      await savePrimary(headers(owner), {
        hubId: comp,
        articleId: replacement,
        articleVersion: candidate.version,
        version: 1,
        confirmReplacement: true,
      });
      assert.equal((await primaryAbout(comp))?.id, story);
      const attempts = await Promise.allSettled([
        savePrimary(headers(owner), {
          hubId: comp,
          articleId: replacement,
          articleVersion: candidate.version,
          version: 2,
          confirmReplacement: true,
        }),
        savePrimary(headers(owner), {
          hubId: comp,
          articleId: replacement,
          articleVersion: candidate.version,
          version: 2,
          confirmReplacement: true,
        }),
      ]);
      assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
      await act(replacement, "publish");
      assert.equal((await primaryAbout(comp))?.id, replacement);
    },
  );
  await t.test(
    "a pending selection for an older version cannot activate on a newer publication",
    async () => {
      const candidate = await make("Synthetic stale pending", {
        competitions: [assoc(comp)],
        teams: [],
        fixtures: [],
      });
      const [current] = await db
        .select()
        .from(primarySelection)
        .where(eq(primarySelection.hubId, comp));
      await savePrimary(headers(owner), {
        hubId: comp,
        articleId: candidate.id,
        articleVersion: candidate.version,
        version: current.version,
        confirmReplacement: true,
      });
      const read = await readArticle(headers(owner), candidate.id);
      await saveArticle(
        headers(owner),
        candidate.id,
        { ...read.snapshot, title: "Newer synthetic pending revision" },
        read.version,
      );
      await act(candidate.id, "publish");
      assert.equal((await primaryAbout(comp))?.id, replacement);
    },
  );
  await t.test(
    "curated featured order is independent and disabled sections retain associations",
    async () => {
      await saveFeatured(headers(owner), {
        hubId: comp,
        version: await hubVersion(comp),
        articleIds: [replacement, story],
      });
      assert.deepEqual(
        (await featuredArticles(comp)).items.map((a) => a.id),
        [replacement, story],
      );
      await assert.rejects(setSection(false, false));
      await setSection(false);
      assert.equal(await primaryAbout(comp), null);
      assert.equal(
        (await hubArticles(comp, { section: "about" })).items.length,
        0,
      );
      assert.equal(
        (await readArticle(headers(owner), story)).snapshot.football
          .competitions[0].sections[0],
        "about",
      );
      await setSection(true);
      assert.equal((await primaryAbout(comp))?.id, replacement);
    },
  );
  await t.test(
    "scheduled exact associations activate atomically under worker publication",
    async () => {
      const candidate = await make("Synthetic scheduled placements", {
        competitions: [assoc(cup, ["news"])],
        teams: [assoc(home, ["news"])],
        fixtures: [],
      });
      const due = new Date(Date.now() + 600000);
      await act(candidate.id, "schedule", {
        localTime: localDateTime(due, "UTC"),
        timeZone: "UTC",
      });
      const claimed = await claimPublication(new Date(due.getTime() + 60000));
      assert(claimed);
      assert.equal(
        (
          await executePublication(claimed, {
            clock: () => new Date(due.getTime() + 60000),
          })
        ).published,
        true,
      );
      assert.equal(
        (await hubArticles(cup, {}, new Date(due.getTime() + 120000))).items
          .length,
        2,
      );
      assert.equal(
        (await hubArticles(comp)).items.some((a) => a.id === candidate.id),
        false,
      );
    },
  );
  await t.test(
    "actual restricted worker inserts football editions and activates an authorized exact pending primary",
    async () => {
      const candidate = await make("Synthetic restricted worker placement", {
        competitions: [assoc(cup)],
        teams: [],
        fixtures: [],
      });
      await savePrimary(headers(owner), {
        hubId: cup,
        articleId: candidate.id,
        articleVersion: candidate.version,
        version: 0,
      });
      await act(candidate.id, "schedule", {
        localTime: localDateTime(new Date(Date.now() + 600000), "UTC"),
        timeZone: "UTC",
      });
      await db
        .update(publishingJob)
        .set({
          runAt: new Date(Date.now() - 60000),
          nextAttemptAt: new Date(Date.now() - 60000),
        })
        .where(eq(publishingJob.articleId, candidate.id));
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        POSTGRES_USER: process.env.WORKER_DB_USER,
        POSTGRES_PASSWORD: process.env.WORKER_DB_PASSWORD,
      };
      for (const key of [
        "MIGRATION_PASSWORD",
        "POSTGRES_BOOTSTRAP_PASSWORD",
        "BETTER_AUTH_SECRET",
        "TRUSTED_PROXY_TOKEN",
        "TEST_RUNTIME_PASSWORD",
      ])
        delete env[key];
      const result = spawnSync(
        process.execPath,
        [
          "--conditions=react-server",
          "--import",
          "tsx",
          "scripts/publishing-worker.ts",
          "--once",
        ],
        { env, encoding: "utf8", timeout: 20000 },
      );
      assert.equal(result.status, 0, result.stdout + result.stderr);
      assert.equal((await primaryAbout(cup))?.id, candidate.id);
      assert(
        (await hubArticles(cup)).items.some((item) => item.id === candidate.id),
      );
    },
  );
  await t.test(
    "aliases enforce UUID, namespace uniqueness, explicit remaps and retirement history",
    async () => {
      const second = (
        await saveFixture(headers(owner), {
          id: null,
          version: 0,
          data: fixtureData(),
        })
      ).id;
      const key = randomUUID();
      const data = {
        id: null,
        version: 0,
        fixtureId: match,
        namespace: "greenball360:test",
        externalId: key,
        state: "active",
        sameMatch: true,
        verification: "Synthetic fixture manually verified for isolated test.",
      };
      await assert.rejects(
        saveAlias(headers(owner), {
          ...data,
          namespace: "greenball360:production",
        }),
      );
      await assert.rejects(
        saveAlias(headers(owner), { ...data, externalId: "same-names" }),
      );
      await assert.rejects(
        saveAlias(headers(owner), { ...data, sameMatch: false }),
      );
      const alias = await saveAlias(headers(owner), data);
      await assert.rejects(saveAlias(headers(owner), data));
      await assert.rejects(
        saveAlias(headers(owner), {
          ...data,
          id: alias.id,
          version: 1,
          fixtureId: second,
        }),
      );
      await saveAlias(headers(owner), {
        ...data,
        id: alias.id,
        version: 1,
        fixtureId: second,
        confirmRemap: true,
      });
      await saveAlias(headers(owner), {
        ...data,
        id: alias.id,
        version: 2,
        fixtureId: second,
        state: "retired",
      });
      assert.equal((await aliasHistory(headers(owner), alias.id)).length, 3);
      assert.equal((await fixtureArticles(second)).items.length, 0);
    },
  );
  await t.test(
    "HTTP boundaries deny anonymous, writer mutation, cross-origin, public host and oversized inputs",
    async () => {
      const context = { params: Promise.resolve({ operation: ["hub-save"] }) };
      const body = {
        id: null,
        version: 0,
        data: {
          kind: "team",
          name: "Denied",
          slug: "denied",
          classification: "club",
        },
      };
      for (const h of [
        headers(),
        headers(writer),
        new Headers({
          ...Object.fromEntries(headers(owner)),
          origin: "https://public.identity.test",
        }),
        new Headers({
          ...Object.fromEntries(headers(owner)),
          host: "public.identity.test",
          "x-forwarded-host": "public.identity.test",
        }),
      ]) {
        h.set("content-type", "application/json");
        const response = await POST(
          new Request("https://admin.identity.test/api/football/hub-save", {
            method: "POST",
            headers: h,
            body: JSON.stringify(body),
          }),
          context,
        );
        assert(response.status >= 400);
      }
      const good = headers(owner);
      good.set("content-type", "application/json");
      assert.equal(
        (
          await POST(
            new Request("https://admin.identity.test/api/football/hub-save", {
              method: "POST",
              headers: good,
              body: " ".repeat(32769),
            }),
            context,
          )
        ).status,
        413,
      );
      assert.equal(OPTIONS().status, 403);
      const response = await GET(
        new Request("https://admin.identity.test/api/football/teams", {
          headers: headers(owner),
        }),
        { params: Promise.resolve({ operation: ["teams"] }) },
      );
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
    },
  );
  await t.test(
    "resource ownership, pagination, archive/delete, unpublication and audit retain history",
    async () => {
      await assert.rejects(
        placementPreview(headers(writer), {
          id: story,
          article: (await readArticle(headers(owner), story)).snapshot,
        }),
      );
      assert(
        (
          await footballSuggestions(headers(writer), {
            kind: "article",
            q: "Synthetic association",
          })
        ).length === 0,
      );
      assert.equal(
        (
          await footballSuggestions(headers(writer), {
            kind: "article",
            ids: [story],
          })
        ).length,
        0,
      );
      assert.equal(
        (
          await footballSuggestions(headers(owner), {
            kind: "team",
            ids: [home],
          })
        )[0].name,
        "Synthetic Home",
      );
      for (let n = 0; n < 21; n++)
        await makeHub("team", `Synthetic extra ${n}`, "club");
      assert.equal(
        (
          await footballDirectory(headers(owner), "teams", {
            q: "Synthetic extra",
            page: 1,
          })
        ).rows.length,
        20,
      );
      assert.equal(
        (
          await footballDirectory(headers(owner), "teams", {
            q: "Synthetic extra",
            page: 2,
          })
        ).rows.length,
        1,
      );
      await archiveEntity(headers(owner), {
        resource: "competitions",
        id: comp,
        version: await hubVersion(comp),
        action: "archive",
      });
      assert.equal((await hubArticles(comp)).items.length, 0);
      assert.equal(await primaryAbout(comp), null);
      await assert.rejects(
        archiveEntity(headers(owner), {
          resource: "competitions",
          id: comp,
          version: await hubVersion(comp),
          action: "delete",
        }),
      );
      assert((await db.select().from(hub).where(eq(hub.id, comp))).length);
      await archiveEntity(headers(owner), {
        resource: "competitions",
        id: comp,
        version: await hubVersion(comp),
        action: "restore",
      });
      assert.equal(
        (await competitionDirectory()).items.some((h) => h.id === comp),
        false,
      );
      await act(story, "unpublish");
      assert.equal((await fixtureArticles(match)).items.length, 0);
      assert.equal(await primaryPreMatchAnalysis(match), null);
      const unused = await makeHub("team", "Synthetic deletable", "club");
      await archiveEntity(headers(owner), {
        resource: "teams",
        id: unused,
        version: 1,
        action: "archive",
      });
      await archiveEntity(headers(owner), {
        resource: "teams",
        id: unused,
        version: 2,
        action: "delete",
      });
      assert.equal(
        (await db.select().from(hub).where(eq(hub.id, unused))).length,
        0,
      );
      const audit = await db.execute<{ total: number }>(
        sql`SELECT count(*)::int AS total FROM staff_audit WHERE event LIKE 'football.%'`,
      );
      assert(audit.rows[0].total > 30);
    },
  );
  await t.test(
    "runtime cannot alter definitions, immutable publication links or alias history",
    async () => {
      const runtime = new pg.Pool({
        host: "db",
        database: process.env.POSTGRES_DB,
        user: process.env.TEST_RUNTIME_USER,
        password: process.env.TEST_RUNTIME_PASSWORD,
      });
      try {
        for (const statement of [
          "UPDATE football_classification SET label='tamper'",
          "DELETE FROM football_publication_hub",
          "DELETE FROM football_alias_event",
        ])
          await assert.rejects(runtime.query(statement));
      } finally {
        await runtime.end();
      }
      assert((await db.select().from(primarySelection)).length >= 2);
      assert((await db.select().from(hubSection)).length > 0);
      assert((await db.select().from(season)).length >= 2);
      assert((await db.select().from(fixture)).length >= 2);
    },
  );
  await t.test(
    "reader directory aliases, stable paging, and historic memberships",
    async () => {
      const publicCup = await makeHub(
        "competition",
        "Discovery Cup",
        "domestic-cup",
      );
      const publicLeague = await makeHub(
        "competition",
        "Discovery League",
        "domestic-league",
      );
      const teams: string[] = [];
      for (let n = 0; n < 13; n++) {
        const row = await saveHub(headers(owner), {
          id: null,
          version: 0,
          data: {
            kind: "team",
            classification: "club",
            slug: "discovery-team-" + n,
            name: n < 2 ? "Discovery São José Athletic" : "Discovery team " + n,
            alternativeNames: n === 0 ? ["Bairro Azul"] : [],
            overview: "Original isolated team profile.",
            ready: true,
            visible: true,
          },
        });
        teams.push(row.id);
      }
      const hidden = await saveHub(headers(owner), {
        id: null,
        version: 0,
        data: {
          kind: "team",
          classification: "club",
          slug: "hidden-discovery-reader",
          name: "Discovery Hidden Football",
          overview: "Private test record.",
          visible: false,
          ready: true,
        },
      });
      const first = await browseEntities("team", {
        term: "Discovery",
        page: 1,
      });
      const second = await browseEntities("team", {
        term: "Discovery",
        page: 2,
      });
      assert.equal(first.total, 13);
      assert.equal(first.items.length, 12);
      assert.equal(second.items.length, 1);
      assert.equal(
        new Set([...first.items, ...second.items].map((row) => row.slug)).size,
        13,
      );
      assert.equal(
        (await browseEntities("team", { term: "SÃO JOSÉ", page: 1 })).items
          .length,
        2,
      );
      assert.equal(
        (await browseEntities("team", { term: "Bairro Azul", page: 1 }))
          .items[0]?.slug,
        "discovery-team-0",
      );
      assert.equal(
        (
          await browseEntities("competition", {
            term: "Discovery",
            leagues: true,
            page: 1,
          })
        ).items.length,
        1,
      );
      assert.equal(await discoveryHub("team", "hidden-discovery-reader"), null);
      const seasonOf = (
        competitionId: string,
        key: string,
        teamIds: string[],
        current = false,
      ) =>
        saveSeason(headers(owner), {
          id: null,
          version: 0,
          data: {
            competitionId,
            key,
            name: key,
            status: current ? "active" : "completed",
            current,
            teamIds,
          },
        });
      await seasonOf(publicLeague, "historic-test", [
        teams[0],
        teams[1],
        hidden.id,
      ]);
      await seasonOf(publicLeague, "current-test", [teams[0], teams[2]], true);
      await seasonOf(publicCup, "cup-test", [teams[0]], true);
      const old = await browseEntities("team", {
        competition: "discovery-league",
        season: "historic-test",
        page: 1,
      });
      assert.deepEqual(old.items.map((row) => row.slug).sort(), [
        "discovery-team-0",
        "discovery-team-1",
      ]);
      assert.equal(
        (await competitionMembers("discovery-league", "current-test", 1, 12))
          .length,
        2,
      );
      assert.equal((await teamMemberships(teams[0], 1, 12)).length, 3);
      assert.equal(
        (await publicSeasons("discovery-league"))[0].key,
        "current-test",
      );
      assert.equal(
        (
          await browseEntities("team", {
            competition: "discovery-cup",
            season: "historic-test",
            page: 1,
          })
        ).total,
        0,
      );
      assert.equal(
        (await browseEntities("team", { term: "<script>", page: 1 })).total,
        0,
      );
    },
  );
  await t.test(
    "public discovery modules inherit placements and analysis filters bind to one fixture",
    async () => {
      const [restored] = await db.select().from(hub).where(eq(hub.id, comp));
      assert.equal(restored.visible, false);
      assert.equal((await leadCoverage(comp)).items.length, 0);
      assert.equal((await hubHighlights(comp)).size, 0);
      await saveHub(headers(owner), {
        id: comp,
        version: restored.version,
        data: {
          kind: "competition",
          name: restored.name,
          slug: restored.slug,
          classification: restored.classification,
          overview: restored.overview,
          visible: true,
          ready: true,
        },
      });
      const editionRow = (
        await db.select().from(season).where(eq(season.competitionId, cup))
      )[0];
      const secondary = (
        await saveFixture(headers(owner), {
          id: null,
          version: 0,
          data: {
            ...fixtureData(),
            competitionId: cup,
            seasonId: editionRow.id,
            localTime: "2027-03-01T20:00",
            status: "upcoming",
            timeZone: "UTC",
          },
        })
      ).id;
      const independent = (
        await saveFixture(headers(owner), {
          id: null,
          version: 0,
          data: {
            ...fixtureData(),
            localTime: "2027-03-02T20:00",
            status: "upcoming",
            timeZone: "UTC",
          },
        })
      ).id;
      const set = await make("Synthetic discovery multi fixture", {
        competitions: [
          {
            id: comp,
            sections: ["match-analysis"],
            mode: "manual",
            primaryAbout: false,
            featured: false,
          },
        ],
        teams: [
          {
            id: home,
            sections: ["match-analysis"],
            mode: "manual",
            primaryAbout: false,
            featured: false,
          },
        ],
        fixtures: [
          {
            id: independent,
            type: "pre-match-analysis",
            primaryAnalysis: false,
          },
          {
            id: secondary,
            type: "post-match-analysis",
            primaryAnalysis: false,
          },
        ],
      });
      assert(
        !(await leadCoverage(comp)).items.some((item) => item.id === set.id),
      );
      await act(set.id, "publish");
      const filters = {
        team: "",
        competition: "",
        season: "",
        date: "",
        type: "",
      } as const;
      const pre = (
        await publishedContent({
          analysis: {
            ...filters,
            type: "pre-match-analysis",
            date: "2027-03-02",
          },
        })
      ).filter((item) => item.id === set.id);
      const post = (
        await publishedContent({
          analysis: {
            ...filters,
            type: "post-match-analysis",
            date: "2027-03-01",
          },
        })
      ).filter((item) => item.id === set.id);
      assert.equal(pre.length, 1);
      assert.equal(post.length, 1);
      assert.equal(pre[0].url, post[0].url);
      const competition = (
        await db.select({ slug: hub.slug }).from(hub).where(eq(hub.id, comp))
      )[0];
      assert(
        !(
          await publishedContent({
            analysis: {
              ...filters,
              competition: competition.slug,
              date: "2027-03-01",
            },
          })
        ).some((item) => item.id === set.id),
      );
      for (const target of [comp, home]) {
        const projected = (await hubHighlights(target)).get("match-analysis");
        assert(projected);
        assert(projected.some((item) => item.id === set.id));
        assert.equal(projected.filter((item) => item.id === set.id).length, 1);
      }
      await act(set.id, "unpublish");
      assert(
        !(await publishedContent({ analysis: filters })).some(
          (item) => item.id === set.id,
        ),
      );
      assert(
        !(await hubHighlights(comp))
          .get("match-analysis")
          ?.some((item) => item.id === set.id),
      );
    },
  );
});
