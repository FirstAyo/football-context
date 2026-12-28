import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { editorialDb as db } from "../../src/server/editorial/db";
import {
  collection,
  author,
  article,
  publicationSettings,
} from "../../src/server/editorial/schema";
import {
  hub,
  season,
  fixture,
  primarySelection,
  featured,
} from "../../src/server/football/schema";
import {
  saveHub,
  saveSeason,
  saveFixture,
  entityDetail,
} from "../../src/server/football/entities";
import {
  savePrimary,
  saveFeatured,
  saveSections,
} from "../../src/server/football/curation";
import { saveArticle } from "../../src/server/editorial/articles";
import {
  workflowDetails,
  workflowMutation,
} from "../../src/server/editorial/workflow";
import { uploadMedia, updateMedia } from "../../src/server/editorial/media";
import { articleInput } from "../../src/lib/editorial/content";
import { defaults } from "../../src/lib/publication";
import photos from "./photos.json";
import { stories, body } from "./stories";

const teams =
  "Harbour Athletic|Westmere|Northbank|Vale Sporting|Cedar Rovers|Kingsport|Meridian|Ironbridge|East Quay|Orchard Vale|Bay United|Summit Athletic|Old Mill|Lake City|Aster Town|Southmoor|Bluehaven|Copperfield|Stonehill|North Pier|Ridge Wanderers|Delta City|Union Park|Seabrook".split(
    "|",
  );
const competitions =
  "Coastal League|Highland Division|Estuary Cup|Founders Shield|Northern Circuit|Island Trophy|Crosswater Cup|Summit League".split(
    "|",
  );
const categories = [
  "football-news",
  "transfer-news",
  "match-analysis",
  "injury-updates",
  "squad-analysis",
  "football-explained",
  "competition-guides",
  "football-tactics",
  "football-history-records",
];
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export async function populate(h: Headers, stage: (s: string) => void) {
  if (
    process.env.POSTGRES_DB !== "reader_demo" ||
    process.env.DEPLOYMENT_ENV !== "local" ||
    !process.env.DEMO_PROJECT
  )
    throw Error("Demo database required");
  const existing = await db.select().from(hub);
  const ids: string[] = [];
  for (const [i, name] of [...competitions, ...teams].entries()) {
    stage(name);
    const kind = i < 8 ? "competition" : "team";
    const classification =
      i >= 8
        ? "club"
        : [0, 1, 4, 7].includes(i)
          ? "domestic-league"
          : i === 3
            ? "domestic-super-cup"
            : "domestic-cup";
    const old = existing.find((row) => row.slug === slug(name));
    const id =
      old?.id ??
      (
        await saveHub(h, {
          id: null,
          version: 0,
          data: {
            kind,
            name,
            classification,
            slug: slug(name),
            visible: true,
            ready: true,
            description: "Fictional demo · " + name,
            overview:
              i < 8
                ? "Explore the format, participating clubs and tactical stories from " +
                  name +
                  "."
                : "Follow " +
                  name +
                  " through training, recruitment and match reports.",
          },
        })
      ).id;
    ids.push(id);
    if (!old && i < 8) {
      const detail = await entityDetail(h, "competitions", id);
      if (detail.sections)
        await saveSections(h, {
          hubId: id,
          version: detail.row.version,
          confirmAffected: false,
          sections: detail.sections.map((s) => ({
            key: s.key,
            enabled: true,
            description: s.description,
            label:
              s.key === "guides"
                ? "Format"
                : s.key === "news"
                  ? "Latest News"
                  : s.label,
          })),
        });
    }
  }
  const clubs = ids.slice(8);
  const editions = await db.select().from(season);
  const seasons: string[] = [];
  for (let i = 0; i < 3; i++) {
    const competitionId = ids[i === 2 ? 1 : 0],
      key = i === 0 ? "2025-26" : "2026-27";
    stage("season " + i);
    seasons.push(
      editions.find((e) => e.key === key && e.competitionId === competitionId)
        ?.id ??
        (
          await saveSeason(h, {
            id: null,
            version: 0,
            data: {
              competitionId,
              key,
              name: key,
              status: i ? "active" : "completed",
              current: i > 0,
              teamIds: i === 2 ? clubs.slice(12) : clubs.slice(0, 12),
            },
          })
        ).id,
    );
  }
  const matches = await db.select().from(fixture),
    fixtures: string[] = [];
  for (let i = 0; i < 16; i++) {
    stage("fixture " + i);
    const offset = i < 8 ? 0 : 12,
      homeId = clubs[offset + (i % 8)],
      awayId = clubs[offset + (i % 8) + 1],
      competitionId = ids[offset ? 1 : 0],
      seasonId = seasons[offset ? 2 : 1];
    fixtures.push(
      matches.find((m) => m.homeId === homeId && m.seasonId === seasonId)?.id ??
        (
          await saveFixture(h, {
            id: null,
            version: 0,
            data: {
              competitionId,
              seasonId,
              homeId,
              awayId,
              localTime:
                "2026-12-" + (i % 2 ? 10 + (i % 8) : 21 + (i % 8)) + "T17:30",
              timeZone: "UTC",
              status: i % 2 ? "completed" : "upcoming",
              membershipPolicy: "strict",
            },
          })
        ).id,
    );
  }
  stage("editorial");
  for (const name of [
    "Iris North",
    "Sam Calder",
    "Asha Field",
    "Leon Marsh",
    "Maya Gable",
  ])
    await db
      .insert(author)
      .values({
        id: randomUUID(),
        name,
        slug: slug(name),
        biography: name + " writes for our fictional demonstration newsroom.",
      })
      .onConflictDoNothing();
  for (const name of [
    "Reading the pitch",
    "Inside the draw",
    "The coaching notebook",
  ])
    await db
      .insert(collection)
      .values({
        id: randomUUID(),
        kind: "series",
        name,
        normalizedName: name.toLowerCase(),
        slug: slug(name),
        description: "A guided learning sequence from the demo desk.",
      })
      .onConflictDoNothing();
  const collections = await db
    .select()
    .from(collection)
    .orderBy(collection.position);
  const series = collections
    .filter((c) => c.kind === "series")
    .sort((a, b) => a.slug.localeCompare(b.slug));
  const topics = collections.filter((c) => c.kind === "topic");
  const writers = await db.select().from(author).orderBy(author.slug);
  const images = [];
  for (const [i, photo] of photos.entries()) {
    stage("photo " + i);
    const name = photo.url.split("/").pop() + ".jpg";
    const path = "/demo/" + name;
    if (!existsSync(path)) throw Error("Missing photo");
    const asset = await uploadMedia(h, readFileSync(path), name);
    const data = {
      name,
      alt: photo.alt,
      credit: "@" + photo.credit + " / Unsplash",
      caption: "Illustrative photography",
      sourceUrl: photo.source,
      license: "Unsplash License",
      rights: "https://unsplash.com/license",
      folderId: null,
    };
    if (!asset.reused) await updateMedia(h, asset.id, data);
    images.push({ ...data, id: asset.id });
    if (i % 10 === 0) console.log("Photo", i);
  }
  const existingArticles = await db.select().from(article);
  const saved: { id: string; slug: string; comp: string; version: number }[] =
    [];
  for (const [i, story] of stories.entries()) {
    const key = story.category;
    const category = categories[key],
      section = [
        "news",
        "transfers",
        "match-analysis",
        "injuries",
        "squad",
        "tactics",
        "guides",
        "tactics",
        "history",
      ][key];
    const index = key === 2 ? i - 14 : i % 24;
    const comp = key === 2 ? 0 : key === 6 ? i - 36 : i % 8;
    const association = (id: string, team = false) => ({
      id,
      sections:
        key === 6 ? (team ? ["about"] : ["about", "guides"]) : [section],
      mode: "manual",
    });
    const football = {
      competitions: [association(ids[comp])],
      teams: [
        association(clubs[index], true),
        association(clubs[(index + 1) % 24], true),
      ],
      fixtures:
        key === 2
          ? [
              {
                id: fixtures[index],
                type: index % 2 ? "post-match-analysis" : "pre-match-analysis",
              },
            ]
          : [],
    };
    const image = i < 52 ? images[i] : undefined;
    const permalink =
      "demo-" + slug(story.title).slice(0, 126).replace(/-$/, "");
    const old = existingArticles.find((a) => a.slug === permalink);
    stage("article " + i);
    const input = articleInput.parse({
      title: story.title,
      slug: permalink,
      excerpt: story.lead,
      categoryId: collections.find((c) => c.slug === category)?.id,
      authors: [{ id: writers[i % 5].id, contribution: "Written by" }],
      topicIds: key >= 5 ? [topics[i % 10].id] : [],
      series:
        key >= 5 && key <= 7
          ? [
              {
                id: series[key === 5 ? 1 : key === 6 ? 0 : 2].id,
                position: i - [30, 38, 44][key - 5] + 1,
              },
            ]
          : [],
      football,
      featuredImageId: image?.id ?? null,
      featuredAlt: image?.alt ?? "",
      body: body(story, i, i === 30 ? images[52] : undefined),
    });
    const row = old ?? (await saveArticle(h, null, input, null));
    const state = await workflowDetails(h, row.id);
    const act = async (action: string, extra = {}) => {
      const current = await workflowDetails(h, row.id);
      stage(action + " " + i);
      await workflowMutation(
        h,
        {
          articleId: row.id,
          articleVersion: current.articleVersion,
          workflowVersion: current.version,
          action,
          ...extra,
        },
        action === "publish"
          ? new Date(Date.now() - (i % 9) * 86400000 - i * 60000)
          : undefined,
      );
    };
    if (
      !old ||
      (state.availability === "never-published" &&
        state.state === "draft" &&
        old.version === 1 &&
        old.title === story.title)
    ) {
      if (i < 55 || i === 58) await act("publish");
      if (i === 56) await act("submit");
      if (i === 57)
        await act("schedule", {
          localTime: new Date(Date.now() + 90 * 86400000)
            .toISOString()
            .slice(0, 16),
          timeZone: "UTC",
        });
      if (i === 58) await act("unpublish");
    }
    saved.push({
      id: row.id,
      slug: permalink,
      comp: ids[comp],
      version: state.articleVersion,
    });
    if (i % 10 === 0) console.log("Story", i);
  }
  stage("placements");
  const active = await db.select().from(primarySelection);
  const features = await db.select().from(featured);
  for (const index of [0, 2, 4, 6]) {
    const item = saved[14 + index];
    if (!active.some((a) => a.fixtureId === fixtures[index]))
      await savePrimary(h, {
        fixtureId: fixtures[index],
        articleId: item.id,
        articleVersion: item.version,
        version: 0,
      });
  }
  for (const item of saved.slice(38, 44)) {
    if (!active.some((a) => a.hubId === item.comp))
      await savePrimary(h, {
        hubId: item.comp,
        articleId: item.id,
        articleVersion: item.version,
        version: 0,
      });
    if (!features.some((a) => a.hubId === item.comp)) {
      const detail = await entityDetail(h, "competitions", item.comp);
      await saveFeatured(h, {
        hubId: item.comp,
        version: detail.row.version,
        articleIds: [item.id],
      });
    }
  }
  const config = defaults("Football Context · Demo");
  config.tagline = "The weekend edition";
  config.sections[0].manual = true;
  config.sections[0].slugs = [14, 30, 0].map((n) => saved[n].slug).join(",");
  await db
    .insert(publicationSettings)
    .values({ key: "public", version: 1, config })
    .onConflictDoNothing();
}
