import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { z } from "zod";
import type { EditorialNode } from "../../src/lib/editorial/content";

const record = z.object({ id: z.uuid() });
const paragraph = (text: string): EditorialNode => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const sectionTitle = (text: string): EditorialNode => ({
  type: "heading",
  attrs: { level: 2 },
  content: [{ type: "text", text }],
});

export async function verifyLongAnalysis(
  page: Page,
  synthetic: {
    suffix: string;
    competitionId: string;
    teamId: string;
    fixtureId: string;
  },
) {
  const admin = new URL(process.env.TEST_ADMIN_URL ?? "");
  const publicOrigin = new URL(process.env.TEST_BASE_URL ?? "");
  if (
    admin.hostname !== "admin.identity.test" ||
    publicOrigin.hostname !== "public.identity.test"
  )
    throw Error("Isolated HTTPS browser only");
  const headers = { origin: admin.origin };
  const api = admin.origin + "/api/editorial";
  async function post(path: string, data: object) {
    const response = await page.request.post(path, { headers, data });
    expect(
      response.ok(),
      new URL(path).pathname + " " + response.status(),
    ).toBe(true);
    return response;
  }
  const lookups = await page.request.get(api + "/lookups");
  expect(lookups.ok()).toBe(true);
  const { collections } = z
    .object({
      collections: z.array(z.object({ id: z.uuid(), slug: z.string() })),
    })
    .parse(await lookups.json());
  const category = collections.find((item) => item.slug === "match-analysis");
  expect(category).toBeDefined();
  const author = record.parse(
    await (
      await post(api + "/author-save", {
        id: null,
        data: {
          name: "Isolated Analysis Editor",
          slug: "isolated-analysis-editor-" + synthetic.suffix,
        },
      })
    ).json(),
  );

  const diagram = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable");
    ctx.fillStyle = "#155140";
    ctx.fillRect(0, 0, 960, 540);
    ctx.strokeStyle = "#e6f3e5";
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 35, 880, 470);
    ctx.beginPath();
    ctx.moveTo(480, 35);
    ctx.lineTo(480, 505);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(480, 270, 65, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = "#ffe37b";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(330, 350);
    ctx.lineTo(615, 170);
    ctx.lineTo(585, 175);
    ctx.moveTo(615, 170);
    ctx.lineTo(604, 200);
    ctx.stroke();
    for (const [x, y, color] of [
      [330, 350, "#fff"],
      [615, 170, "#fff"],
      [480, 330, "#ff815d"],
      [530, 218, "#ff815d"],
    ] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, 2 * Math.PI);
      ctx.fill();
    }
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const upload = await page.request.post(api + "/upload", {
    data: Buffer.from(diagram, "base64"),
    headers: {
      ...headers,
      "content-type": "image/png",
      "x-file-name": "isolated-reading-diagram.png",
    },
  });
  expect(upload.ok()).toBe(true);
  const image = record.parse(await upload.json());
  const caption = "Synthetic passing lane drawn for the isolated reading test";
  const alt =
    "Pitch diagram with two white attackers, two orange defenders and a diagonal pass.";
  await post(api + "/media-save", {
    id: image.id,
    data: {
      name: "Isolated test passing lane",
      alt,
      caption,
      credit: "Football Context test fixture",
      sourceUrl: "",
      license: "Original test asset",
      rights: "Created for isolated testing only.",
      folderId: null,
    },
  });
  const cell = (type: string, text: string): EditorialNode => ({
    type,
    content: [paragraph(text)],
  });
  const table: EditorialNode = {
    type: "table",
    attrs: { caption: "Passing options in the isolated test pattern" },
    content: [
      {
        type: "tableRow",
        content: [
          "Movement",
          "Pressing",
          "Depth",
          "Options",
          "Time",
          "Angle",
          "Support",
          "Cover",
          "Target",
        ].map((name) => cell("tableHeader", name)),
      },
      {
        type: "tableRow",
        content: [
          "Diagonal",
          "Patient",
          "Medium",
          "Two outlets",
          "Second touch",
          "Open",
          "Near side",
          "Weak side",
          "Wide zone",
        ].map((name) => cell("tableCell", name)),
      },
    ],
  };
  const body: EditorialNode[] = [
    sectionTitle("Recovering the passing lane"),
    paragraph(
      "In this fictional exercise the deep defender carries the ball diagonally across the narrow first line. The wide receiver waits until the opposite defender shifts toward the ball.",
    ),
    {
      type: "mediaImage",
      attrs: {
        mediaId: image.id,
        alt,
        caption,
        credit: "Football Context test fixture",
      },
    },
    sectionTitle("Reading the first movement"),
    paragraph(
      "The purpose is to observe which defender leaves the central channel and when the next player can offer a passing angle behind that movement.",
    ),
    table,
    sectionTitle("Protecting the far side"),
    paragraph(
      "When the diagonal reaches the wide zone, the remaining midfielder stays connected to the back line. This gives the team an option to recycle possession.",
    ),
  ];
  async function publish(
    label: string,
    type: "pre-match-analysis" | "post-match-analysis",
    long: boolean,
  ) {
    const slug = "isolated-analysis-" + synthetic.suffix + "-" + label;
    const article = z.object({ id: z.uuid(), version: z.number().int() }).parse(
      await (
        await post(api + "/save", {
          id: null,
          version: null,
          mutationId: randomUUID(),
          article: {
            title:
              label === "long"
                ? "Reading the diagonal passing lane"
                : "Isolated " + label + " analysis " + synthetic.suffix,
            slug,
            categoryId: category?.id,
            authors: [{ id: author.id }],
            body: {
              type: "doc",
              content: long
                ? body
                : [
                    paragraph(
                      "Original companion coverage for the isolated fictional fixture.",
                    ),
                  ],
            },
            football: {
              competitions: [
                {
                  id: synthetic.competitionId,
                  sections: ["match-analysis"],
                  mode: "manual",
                },
              ],
              teams: [
                {
                  id: synthetic.teamId,
                  sections: ["match-analysis"],
                  mode: "manual",
                },
              ],
              fixtures: [
                { id: synthetic.fixtureId, type, primaryAnalysis: false },
              ],
            },
            sources: [],
            excerpt: long
              ? "A fictional tactical exercise about diagonals and support."
              : "",
          },
        })
      ).json(),
    );
    const draft = await page.request.get(
      publicOrigin.origin + "/articles/" + slug,
    );
    expect(draft.status()).toBe(404);
    const workflow = await page.request.get(
      admin.origin + "/api/workflow/articles/" + article.id,
    );
    const state = z
      .object({ version: z.number().int(), articleVersion: z.number().int() })
      .parse(await workflow.json());
    await post(admin.origin + "/api/workflow/actions", {
      articleId: article.id,
      articleVersion: state.articleVersion,
      workflowVersion: state.version,
      action: "publish",
    });
    return slug;
  }
  const pre = await publish("long", "pre-match-analysis", true);
  await publish("post", "post-match-analysis", false);
  await publish("followup", "pre-match-analysis", false);
  const url = publicOrigin.origin + "/articles/" + pre;
  const publicPage = await page.context().newPage();
  try {
    for (const width of [1440, 390]) {
      await publicPage.setViewportSize({ width, height: 900 });
      const response = await publicPage.goto(url);
      expect(response?.status()).toBe(200);
      await expect(publicPage.locator(".reading-match h2")).toHaveText(
        "Pre-match analysis",
      );
      await expect(publicPage.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        url,
      );
      const toc = publicPage.getByRole("navigation", { name: "On this page" });
      if (width < 600)
        await publicPage.locator(".reading-mobile-toc summary").press("Enter");
      await expect(toc.getByRole("link")).toHaveCount(3);
      expect(
        await publicPage.locator(".reading-related .tile").count(),
      ).toBeGreaterThanOrEqual(2);
      const region = publicPage.getByRole("region", {
        name: "Passing options in the isolated test pattern",
      });
      if (width < 600)
        await expect(region).toHaveAttribute("data-overflow", "true");
      await expect(publicPage.getByRole("img", { name: alt })).toBeVisible();
      await publicPage.screenshot({
        path:
          "test-results/phase-07-4/after/isolated-long-analysis-" +
          width +
          ".png",
        fullPage: true,
      });
      await toc.getByRole("link", { name: "Protecting the far side" }).click();
      await expect(publicPage).toHaveURL(/#protecting-the-far-side$/);
      expect(
        await publicPage.evaluate(
          () => document.documentElement.scrollWidth === innerWidth,
        ),
      ).toBe(true);
    }
  } finally {
    await publicPage.close();
  }
}
