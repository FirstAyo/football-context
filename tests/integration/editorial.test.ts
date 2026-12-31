import assert from "node:assert/strict";
import { test, after } from "node:test";
import { randomUUID, createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { runImageCycle } from "../../src/server/editorial/variants";
import { publicVariantResponse } from "../../src/server/editorial/public-media";
import { getVariant } from "../../src/server/editorial/storage";
import { eq, sql } from "drizzle-orm";
import { getPool } from "../../src/server/database";
import { getAuth } from "../../src/server/identity/auth";
import {
  bootstrapOwner,
  createInvitation,
  acceptInvitation,
} from "../../src/server/identity/staff";
import { CookieJar, emailText, fragmentToken, totp } from "../helpers/identity";
import { seedEditorial } from "../../src/server/editorial/seeds";
import { editorialDb as db } from "../../src/server/editorial/db";
import {
  article,
  collection,
  mediaAsset,
  mediaVariants,
  articleRevision,
} from "../../src/server/editorial/schema";
import {
  listArticles,
  readArticle,
  saveArticle,
  articleAction,
} from "../../src/server/editorial/articles";
import {
  saveCollection,
  collectionAction,
  listCollections,
  saveAuthor,
  seriesMembers,
  editorialSuggestions,
} from "../../src/server/editorial/collections";
import {
  uploadMedia,
  processImage,
  deliverMedia,
  mediaAction,
  listMedia,
} from "../../src/server/editorial/media";
import {
  objectStorage,
  checkStorage,
} from "../../src/server/editorial/storage";
import {
  renderDocument,
  renderPublishedDocument,
} from "../../src/server/editorial/render";
import {
  emptyDocument,
  articleInput,
  parseDocument,
} from "../../src/lib/editorial/content";
import { recoveryMaterial } from "../../src/server/editorial/recovery";
import {
  GET,
  POST,
} from "../../src/app/admin/api/editorial/[...operation]/route";
if (
  process.env.DEPLOYMENT_ENV !== "test" ||
  !process.env.POSTGRES_DB?.startsWith("identity_spec_")
)
  throw new Error("Fresh isolated DB required");
after(async () => {
  await getPool().end();
});
const auth = getAuth();
const password = "Test-only-" + randomUUID();
const headers = (jar?: CookieJar, path = "/api/editorial/save") =>
  new Headers({
    host: "admin.identity.test",
    "x-forwarded-host": "admin.identity.test",
    "x-forwarded-proto": "https",
    "x-internal-proxy-key": process.env.TRUSTED_PROXY_TOKEN!,
    origin: "https://admin.identity.test",
    "x-identity-path": path,
    cookie: jar?.header ?? "",
  });
async function enroll(role: string) {
  const email = `editorial-${randomUUID()}@identity.test`;
  if (role === "owner")
    await bootstrapOwner({ email, name: "Editorial Test Owner", password });
  else {
    await createInvitation(email, [role], null);
    await acceptInvitation({
      token: fragmentToken(
        await emailText(email, "Your editorial studio invitation"),
      ),
      name: "Editorial Test " + role,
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
test("editorial persistence, permissions, sanitization and private object storage", async (t) => {
  let owner: CookieJar, writer: CookieJar, seo: CookieJar;
  let categoryId = "";
  let draft: Awaited<ReturnType<typeof saveArticle>>;
  let firstRevision = "";
  let imageId = "";
  await t.test(
    "seed reruns preserve administrator changes and never create authors or articles",
    async () => {
      await seedEditorial();
      await seedEditorial();
      const rows = await db.select().from(collection);
      assert.equal(rows.filter((r) => r.kind === "category").length, 9);
      assert.equal(rows.filter((r) => r.kind === "topic").length, 10);
      categoryId = rows.find((r) => r.kind === "category")!.id;
      await db
        .update(collection)
        .set({ description: "Administrator edited seed" })
        .where(eq(collection.id, categoryId));
      await seedEditorial();
      assert.equal(
        (
          await db
            .select()
            .from(collection)
            .where(eq(collection.id, categoryId))
        )[0].description,
        "Administrator edited seed",
      );
      assert.equal((await db.select().from(article)).length, 0);
    },
  );
  await t.test("real verified MFA sessions are required", async () => {
    owner = await enroll("owner");
    writer = await enroll("writer");
    seo = await enroll("seo-specialist");
    await assert.rejects(listArticles(headers(), {}));
  });
  const make = (title: string) =>
    articleInput.parse({
      title,
      slug: title.toLowerCase().replaceAll(" ", "-"),
      categoryId,
      body: emptyDocument,
    });
  await t.test(
    "draft creation is idempotent and optimistic concurrency rejects stale edits",
    async () => {
      const body = make("Original evidence");
      const mutation = randomUUID();
      draft = await saveArticle(
        headers(writer),
        null,
        body,
        null,
        "manual",
        mutation,
      );
      assert.equal(
        (
          await saveArticle(
            headers(writer),
            null,
            body,
            null,
            "manual",
            mutation,
          )
        ).id,
        draft.id,
      );
      const before = await readArticle(headers(writer), draft.id);
      firstRevision = before.revisions[0].id;
      const changed = { ...before.snapshot, title: "Updated evidence" };
      draft = await saveArticle(
        headers(writer),
        draft.id,
        changed,
        draft.version,
      );
      await assert.rejects(
        saveArticle(
          headers(writer),
          draft.id,
          { ...changed, title: "Stale" },
          1,
        ),
        (error) => (error as { code: string }).code === "conflict",
      );
      assert.equal(
        (await readArticle(headers(writer), draft.id)).snapshot.title,
        "Updated evidence",
      );
    },
  );
  await t.test(
    "ownership boundaries include search OR branches and bulk rollback",
    async () => {
      const other = await saveArticle(
        headers(owner),
        null,
        make("Private owner evidence"),
        null,
      );
      await assert.rejects(readArticle(headers(writer), other.id));
      assert.equal(
        (await listArticles(headers(writer), { q: "evidence" })).total,
        1,
      );
      await assert.rejects(
        articleAction(headers(writer), {
          action: "archive",
          ids: [draft.id, other.id],
          versions: { [draft.id]: draft.version, [other.id]: other.version },
        }),
      );
      assert.equal(
        (await readArticle(headers(writer), draft.id)).archivedAt,
        null,
      );
    },
  );
  await t.test(
    "SEO role can update metadata while core content remains guarded",
    async () => {
      const current = await readArticle(headers(seo), draft.id);
      await assert.rejects(
        saveArticle(
          headers(seo),
          draft.id,
          { ...current.snapshot, title: "Unauthorized body edit" },
          current.version,
        ),
      );
      draft = await saveArticle(
        headers(seo),
        draft.id,
        { ...current.snapshot, seoTitle: "Useful search title" },
        current.version,
      );
      await assert.rejects(
        saveArticle(
          headers(owner),
          draft.id,
          {
            ...current.snapshot,
            canonicalOverride: "https://evil.test/articles/x",
            canonicalReason: "An explained but invalid external canonical",
          },
          draft.version,
        ),
      );
    },
  );
  await t.test(
    "revision restoration creates a new revision and duplicate preserves original",
    async () => {
      const restored = await articleAction(headers(writer), {
        action: "restore-revision",
        ids: [draft.id],
        versions: { [draft.id]: draft.version },
        revisionId: firstRevision,
      });
      assert("id" in restored);
      draft = restored;
      const current = await readArticle(headers(writer), draft.id);
      assert.equal(current.snapshot.title, "Original evidence");
      assert(current.revisions.length >= 4);
      const copy = await articleAction(headers(writer), {
        action: "duplicate",
        ids: [draft.id],
      });
      assert("id" in copy);
      assert.notEqual(copy.id, draft.id);
      assert.match(
        (await readArticle(headers(writer), copy.id)).snapshot.title,
        /copy/,
      );
    },
  );
  await t.test(
    "typed hierarchy, duplicate normalization, tag merge and ordered series persist",
    async () => {
      const parent = await saveCollection(headers(owner), null, {
        kind: "category",
        name: "Learning",
        slug: "learning",
      });
      const child = await saveCollection(headers(owner), null, {
        kind: "category",
        name: "Nested learning",
        slug: "nested-learning",
        parentId: parent.id,
      });
      await assert.rejects(
        saveCollection(headers(owner), parent.id, {
          kind: "category",
          name: "Learning",
          slug: "learning",
          parentId: child.id,
        }),
      );
      const a = await saveCollection(headers(owner), null, {
        kind: "tag",
        name: "Women's football",
        slug: "women",
      });
      await assert.rejects(
        saveCollection(headers(owner), null, {
          kind: "tag",
          name: "Womens football",
          slug: "duplicate-women",
        }),
      );
      const b = await saveCollection(headers(owner), null, {
        kind: "tag",
        name: "Analysis",
        slug: "analysis",
      });
      const series = await saveCollection(headers(owner), null, {
        kind: "series",
        name: "Learn the game",
        slug: "learn-the-game",
      });
      const author = await saveAuthor(headers(owner), null, {
        name: "Test-only Original Author",
        slug: "test-author",
      });
      let current = await readArticle(headers(owner), draft.id);
      draft = await saveArticle(
        headers(owner),
        draft.id,
        {
          ...current.snapshot,
          tagIds: [a.id, b.id],
          series: [{ id: series.id, position: 1 }],
          authors: [{ id: author.id, contribution: "Author" }],
        },
        current.version,
      );
      const second = await saveArticle(
        headers(owner),
        null,
        { ...make("Second chapter"), series: [{ id: series.id, position: 2 }] },
        null,
      );
      await collectionAction(headers(owner), {
        kind: "series",
        action: "order",
        ids: [series.id],
        order: [second.id, draft.id],
      });
      assert.deepEqual(
        (await seriesMembers(headers(owner), series.id)).map((r) => r.id),
        [second.id, draft.id],
      );
      await collectionAction(headers(owner), {
        kind: "tag",
        action: "merge",
        ids: [a.id],
        targetId: b.id,
      });
      current = await readArticle(headers(owner), draft.id);
      assert.deepEqual(current.snapshot.tagIds, [b.id]);
      assert.equal(current.authors[0].name, "Test-only Original Author");
      assert.equal(
        (
          await editorialSuggestions(headers(writer), {
            kind: "tag",
            q: "Analysis",
          })
        ).length,
        1,
      );
      assert.equal(
        (await listCollections(headers(owner), "tag", { q: "Analysis" })).total,
        1,
      );
      await assert.rejects(
        collectionAction(headers(writer), {
          kind: "tag",
          action: "archive",
          ids: [b.id],
        }),
      );
    },
  );
  await t.test("content is rendered from sanitized structured JSON", () => {
    const rendered = renderDocument({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "<script>alert(1)</script>" }],
        },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Safe bold", marks: [{ type: "bold" }] },
          ],
        },
      ],
    });
    assert(!rendered.html.includes("<script>"));
    assert(rendered.html.includes("<strong>"));
    assert.throws(() =>
      renderDocument({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Bad",
                marks: [
                  { type: "link", attrs: { href: "javascript:alert(1)" } },
                ],
              },
            ],
          },
        ],
      }),
    );
  });
  const bytes = await sharp({
    create: { width: 600, height: 400, channels: 3, background: "#176449" },
  })
    .png()
    .toBuffer();
  await t.test(
    "published article rendering preserves safe semantics and snapshot media",
    () => {
      const imageId = randomUUID(),
        reserved = randomUUID();
      const body = parseDocument({
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 2, id: "safe-anchor" },
            content: [{ type: "text", text: "Guide" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Jump to guide",
                marks: [{ type: "link", attrs: { href: "#safe-anchor" } }],
              },
            ],
          },
          {
            type: "table",
            attrs: { caption: "Published data" },
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Column" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "mediaImage",
            attrs: { mediaId: imageId, caption: "Author caption" },
          },
          {
            type: "mediaImage",
            attrs: { mediaId: reserved, alt: "Unavailable" },
          },
        ],
      });
      const rendered = renderPublishedDocument(body, [
        {
          id: imageId,
          width: 800,
          height: 600,
          alt: "A view of the pitch",
          caption: "Media caption",
          credit: "Photographer credit",
          license: "Test license",
          sourceUrl: "",
        },
      ]);
      assert.match(
        rendered.html,
        /<h2 id="safe-anchor" tabindex="-1">Guide<\/h2>/,
      );
      assert.match(rendered.html, /href="#safe-anchor"/);
      assert.match(
        rendered.html,
        /role="region"[^>]*aria-label="Published data"/,
      );
      assert.match(rendered.html, /<caption>Published data<\/caption>/);
      assert.match(rendered.html, /<th/);
      assert.match(rendered.html, /width="800" height="600"/);
      assert.match(rendered.html, /Author caption · Photographer credit/);
      assert(!rendered.html.includes(reserved));
      const legacy = renderPublishedDocument(
        {
          type: "doc",
          content: [
            {
              type: "script",
              content: [{ type: "text", text: "invalid script" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "<b>Text</b>",
                  marks: [
                    { type: "link", attrs: { href: "javascript:alert(1)" } },
                  ],
                },
              ],
            },
          ],
        },
        [],
      );
      assert.match(legacy.html, /&lt;b&gt;Text&lt;\/b&gt;/);
      assert.doesNotMatch(legacy.html, /invalid script|javascript:|<script/);
    },
  );
  await t.test(
    "supported raster decoders strip source metadata and bound dimensions",
    async () => {
      const jpeg = await sharp(bytes)
        .withExif({ IFD0: { Artist: "Disposable test metadata" } })
        .jpeg()
        .toBuffer();
      assert((await sharp(jpeg).metadata()).exif);
      for (const raster of [
        jpeg,
        await sharp(bytes).webp().toBuffer(),
        await sharp(bytes).avif().toBuffer(),
      ]) {
        const result = await processImage(raster);
        const metadata = await sharp(result.display).metadata();
        assert.equal(metadata.format, "webp");
        assert(!metadata.exif);
        assert(!metadata.icc);
      }
      await assert.rejects(
        processImage(
          await sharp({
            create: { width: 10001, height: 1, channels: 3, background: "red" },
          })
            .png()
            .toBuffer(),
        ),
      );
    },
  );
  await t.test(
    "real S3 upload creates optimized stripped derivatives and rejects invalid input",
    async () => {
      await checkStorage();
      await assert.rejects(
        processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),
      );
      await assert.rejects(processImage(Buffer.alloc(12582913)));
      await assert.rejects(processImage(Buffer.from([255, 216, 255, 0])));
      const result = await uploadMedia(headers(writer), bytes, "original.png");
      imageId = result.id;
      assert.equal(
        (await uploadMedia(headers(writer), bytes, "again.png")).id,
        imageId,
      );
      const file = await deliverMedia(headers(writer), imageId, "display");
      const metadata = await sharp(file).metadata();
      assert.equal(metadata.format, "webp");
      assert.equal(metadata.width, 600);
      assert(!metadata.exif);
      assert(!metadata.xmp);
      assert.equal(await runImageCycle(imageId), "ready");
      assert.equal(await runImageCycle(imageId), "idle");
      const [manifest] = await db.select().from(mediaVariants).where(eq(mediaVariants.assetId, imageId));
      assert.equal(manifest.state, "ready");
      assert(manifest.items.some((item) => item.format === "avif"));
      for (const variant of manifest.items) {
        const output = await getVariant(imageId, variant);
        assert.equal(output.length, variant.bytes);
        const picture = await sharp(output).metadata();
        assert.equal(picture.width, variant.width);
        assert.equal(picture.height, variant.height);
        assert(!picture.exif);
        assert(variant.width <= metadata.width);
      }
      const get = new Request("https://public.identity.test/media/" + imageId + "/v1-320.webp", {
        headers: { "if-none-match": "*" },
      });
      assert.equal((await publicVariantResponse(get, imageId, "v1-320.webp")).status, 404);
      await assert.rejects(deliverMedia(headers(), imageId, "display"));
      const other = await uploadMedia(headers(owner), bytes, "owner-image.png");
      await assert.rejects(deliverMedia(headers(writer), other.id, "display"));
      writeFileSync(
        ".test-fixtures/storage-persistence.json",
        JSON.stringify({
          id: imageId,
          hash: createHash("sha256").update(file).digest("hex"),
        }),
      );
    },
  );
  await t.test(
    "partial object failure reserves durable cleanup and succeeds on explicit retry",
    async () => {
      const distinct = await sharp(bytes).tint("red").png().toBuffer();
      let calls = 0;
      await assert.rejects(
        uploadMedia(headers(writer), distinct, "failure.png", null, {
          get: objectStorage.get,
          put: async (...args) => {
            if (++calls === 2) throw new Error("Injected write failure");
            await objectStorage.put(...args);
          },
          remove: async () => {
            throw new Error("Injected cleanup failure");
          },
        }),
      );
      const pending = (
        await listMedia(headers(owner), { status: "pending" })
      ).rows.find((r) => r.state === "cleanup");
      assert(pending);
      assert(pending.bytes > 0);
      await mediaAction(headers(owner), pending.id, "cleanup");
      assert.equal(
        (
          await db
            .select()
            .from(mediaAsset)
            .where(eq(mediaAsset.id, pending.id))
        ).length,
        0,
      );
    },
  );
  await t.test(
    "current and retained revision media references prevent file deletion",
    async () => {
      const current = await readArticle(headers(writer), draft.id);
      draft = await saveArticle(
        headers(writer),
        draft.id,
        {
          ...current.snapshot,
          featuredImageId: imageId,
          featuredAlt: "Original test illustration",
        },
        current.version,
      );
      await assert.rejects(mediaAction(headers(writer), imageId, "delete"));
      const latest = await readArticle(headers(writer), draft.id);
      draft = await saveArticle(
        headers(writer),
        draft.id,
        { ...latest.snapshot, featuredImageId: null },
        latest.version,
      );
      await assert.rejects(mediaAction(headers(writer), imageId, "delete"));
      assert(
        (
          await db
            .select()
            .from(articleRevision)
            .where(eq(articleRevision.articleId, draft.id))
        ).length > 0,
      );
    },
  );
  await t.test(
    "query pagination/sorting and quota failures remain bounded",
    async () => {
      for (let index = 0; index < 22; index++)
        await saveArticle(
          headers(owner),
          null,
          make(`Pagination sample ${String(index).padStart(2, "0")}`),
          null,
        );
      const results = await listArticles(headers(owner), {
        q: "Pagination sample",
        page: 2,
        sort: "title",
        category: categoryId,
      });
      assert.equal(results.total, 22);
      assert.equal(results.rows.length, 2);
      assert.equal(results.rows[0].title, "Pagination sample 20");
      await assert.rejects(listArticles(headers(owner), { page: 1001 }));
      const [asset] = await db
        .select()
        .from(mediaAsset)
        .where(eq(mediaAsset.id, imageId));
      const previousQuota = process.env.MEDIA_QUOTA_BYTES;
      process.env.MEDIA_QUOTA_BYTES = "1048576";
      await db
        .update(mediaAsset)
        .set({ bytes: 1048576 })
        .where(eq(mediaAsset.id, imageId));
      try {
        const distinct = await sharp(bytes).tint("blue").png().toBuffer();
        await assert.rejects(
          uploadMedia(headers(writer), distinct, "quota.png"),
          (error) => (error as { code: string }).code === "quota",
        );
      } finally {
        await db
          .update(mediaAsset)
          .set({ bytes: asset.bytes })
          .where(eq(mediaAsset.id, imageId));
        process.env.MEDIA_QUOTA_BYTES = previousQuota;
      }
    },
  );
  await t.test(
    "HTTP boundary rejects public origin, missing session, malformed payload and recovery bypass",
    async () => {
      const path = "/api/editorial/save";
      const cross = headers(owner, path);
      cross.set("origin", "https://public.identity.test");
      cross.set("content-type", "application/json");
      const invalid = headers(owner, path);
      invalid.set("content-type", "application/json");
      assert.equal(
        (
          await POST(
            new Request("https://admin.identity.test" + path, {
              method: "POST",
              headers: invalid,
              body: "{}",
            }),
            { params: Promise.resolve({ operation: ["save"] }) },
          )
        ).status,
        400,
      );
      const oversized = headers(owner, "/api/editorial/upload");
      oversized.set("content-type", "application/octet-stream");
      oversized.set("content-length", "12582913");
      assert.equal(
        (
          await POST(
            new Request("https://admin.identity.test/api/editorial/upload", {
              method: "POST",
              headers: oversized,
              body: Buffer.from("test"),
            }),
            { params: Promise.resolve({ operation: ["upload"] }) },
          )
        ).status,
        413,
      );
      assert.equal(
        (
          await POST(
            new Request("https://admin.identity.test" + path, {
              method: "POST",
              headers: cross,
              body: "{}",
            }),
            { params: Promise.resolve({ operation: ["save"] }) },
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await GET(
            new Request("https://admin.identity.test/api/editorial/articles", {
              headers: headers(undefined, "/api/editorial/articles"),
            }),
            { params: Promise.resolve({ operation: ["articles"] }) },
          )
        ).status,
        401,
      );
      const one = await recoveryMaterial(headers(writer), draft.id);
      assert.notEqual(
        one.scope,
        (await recoveryMaterial(headers(owner), draft.id)).scope,
      );
      await assert.rejects(recoveryMaterial(headers(), draft.id));
      const audit = await db.execute<{ metadata: unknown }>(
        sql`SELECT metadata FROM staff_audit WHERE event LIKE 'article.%'`,
      );
      assert(audit.rows.length > 0);
      assert(!JSON.stringify(audit.rows).includes("Original evidence"));
    },
  );
});
