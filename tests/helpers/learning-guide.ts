import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { z } from "zod";

export async function verifyLearningGuide(
  page: Page,
  suffix: string,
  competitionId: string,
) {
  const admin = new URL(process.env.TEST_ADMIN_URL ?? "");
  const publicSite = new URL(process.env.TEST_BASE_URL ?? "");
  if (
    admin.hostname !== "admin.identity.test" ||
    publicSite.hostname !== "public.identity.test"
  )
    throw new Error("Isolated HTTPS browser required");

  const api = admin.origin + "/api/editorial";
  const workflow = admin.origin + "/api/workflow";
  const record = z.object({ id: z.uuid() });
  const request = page.request;
  async function post(url: string, data: object) {
    const response = await request.post(url, {
      headers: { origin: admin.origin },
      data,
    });
    expect(response.status(), new URL(url).pathname).toBeLessThan(300);
    return response.json();
  }
  async function collection(
    kind: "topic" | "series",
    name: string,
    slug: string,
  ) {
    return record.parse(
      await post(api + "/collection-save", {
        id: null,
        data: {
          kind,
          name,
          slug,
          description: "An original fictional test collection.",
        },
      }),
    ).id;
  }

  const { collections } = z
    .object({
      collections: z.array(z.object({ id: z.uuid(), slug: z.string() })),
    })
    .parse(await (await request.get(api + "/lookups")).json());
  const category = collections.find(
    ({ slug }) => slug === "football-explained",
  );
  if (!category) throw new Error("Isolated category is missing");
  const author = record.parse(
    await post(api + "/author-save", {
      id: null,
      data: {
        name: "Isolated Learning Editor " + suffix,
        slug: "isolated-learning-editor-" + suffix,
      },
    }),
  );
  const topicSlug = "isolated-learning-topic-" + suffix;
  const seriesSlug = "isolated-reading-order-" + suffix;
  const privateSlug = "isolated-private-subject-" + suffix;
  const topicName =
    "Princípios de organização e exploração dos espaços em situações de futebol " +
    suffix;
  const topicId = await collection("topic", topicName, topicSlug);
  const seriesId = await collection(
    "series",
    "Isolated reading order " + suffix,
    seriesSlug,
  );
  const privateTopic = await collection(
    "topic",
    "Private unpublished subject " + suffix,
    privateSlug,
  );
  const slug = "isolated-learning-guide-" + suffix;
  const article = {
    title: "Understanding space between the lines in a fictional exercise",
    slug,
    categoryId: category.id,
    topicIds: [topicId],
    series: [{ id: seriesId, position: 1 }],
    authors: [{ id: author.id }],
    excerpt: "An original example for the isolated learning workflow.",
    football: {
      competitions: [{ id: competitionId, sections: ["news"], mode: "manual" }],
    },
    sources: [
      {
        label: "Example exercise source",
        url: "https://example.org/learning-reference",
      },
    ],
    body: {
      type: "doc",
      content: [
        "Define the space",
        "Find a passing option",
        "Review the decision",
      ].flatMap((text) => [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Original synthetic copy for the isolated learning browser fixture.",
            },
          ],
        },
      ]),
    },
  };
  const id = record.parse(
    await post(api + "/save", {
      id: null,
      version: null,
      mutationId: randomUUID(),
      article,
    }),
  ).id;
  async function state() {
    return z
      .object({ version: z.number().int(), articleVersion: z.number().int() })
      .parse(await (await request.get(workflow + "/articles/" + id)).json());
  }
  async function change(action: "publish" | "unpublish") {
    const current = await state();
    await post(workflow + "/actions", {
      articleId: id,
      articleVersion: current.articleVersion,
      workflowVersion: current.version,
      action,
    });
  }
  const canonical = publicSite.origin + "/articles/" + slug;
  const topic = publicSite.origin + "/topics/" + topicSlug;
  const sequence = publicSite.origin + "/series/" + seriesSlug;
  const privacy = publicSite.origin + "/topics/" + privateSlug;
  for (const url of [canonical, topic, sequence, privacy])
    expect((await request.get(url)).status()).toBe(404);
  await change("publish");
  const reader = await page.context().newPage();
  mkdirSync("test-results/phase-07-5/after", { recursive: true });
  try {
    await reader.setViewportSize({ width: 1440, height: 900 });
    expect((await reader.goto(sequence))?.status()).toBe(200);
    await expect(reader.locator(".learning-order li")).toHaveCount(1);
    await expect(
      reader.getByRole("link", { name: "Start reading" }),
    ).toHaveAttribute("href", "/articles/" + slug);
    await reader.screenshot({
      path: "test-results/phase-07-5/after/isolated-single-series-1440.png",
      fullPage: true,
    });
    await reader.setViewportSize({ width: 320, height: 800 });
    expect((await reader.goto(topic))?.status()).toBe(200);
    await expect(reader.locator("h1")).toHaveText(topicName);
    await expect(reader.locator(".learning-card h3 a")).toHaveAttribute(
      "href",
      "/articles/" + slug,
    );
    expect(
      await reader.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    ).toBe(true);
    await reader.screenshot({
      path: "test-results/phase-07-5/after/isolated-topic-320.png",
      fullPage: true,
    });
    await reader.goto(canonical);
    await expect(reader.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      canonical,
    );
    await expect(
      reader
        .getByRole("navigation", { name: "Article topics" })
        .getByRole("link"),
    ).toHaveAttribute("href", "/topics/" + topicSlug);
    await expect(
      reader.getByRole("link", { name: "Example exercise source" }),
    ).toBeVisible();
    await expect(reader.locator(".reading-mobile-toc summary")).toBeVisible();

    await post(api + "/save", {
      id,
      version: (await state()).articleVersion,
      mutationId: randomUUID(),
      article: {
        ...article,
        topicIds: [privateTopic],
        series: [{ id: seriesId, position: 1 }],
      },
    });
    expect((await request.get(privacy)).status()).toBe(404);
    expect((await request.get(topic)).status()).toBe(200);
    await change("publish");
    expect((await request.get(privacy)).status()).toBe(200);
    expect((await request.get(topic)).status()).toBe(404);
    await change("unpublish");
    for (const url of [canonical, sequence, privacy])
      expect((await request.get(url)).status()).toBe(404);
    expect(
      await (await request.get(publicSite.origin + "/sitemap.xml")).text(),
    ).not.toContain(slug);
  } finally {
    await reader.close();
  }
}
