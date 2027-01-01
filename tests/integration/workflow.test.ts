import { GET as rss } from "../../src/app/(public)/rss.xml/route";
import assert from "node:assert/strict";
import { test, after } from "node:test";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { getPool } from "../../src/server/database";
import { getAuth } from "../../src/server/identity/auth";
import { user as staffUser } from "../../src/server/identity/schema";
import {
  bootstrapOwner,
  createInvitation,
  acceptInvitation,
} from "../../src/server/identity/staff";
import { CookieJar, emailText, fragmentToken, totp } from "../helpers/identity";
import { editorialDb as db } from "../../src/server/editorial/db";
import { seedEditorial } from "../../src/server/editorial/seeds";
import { collection, author, mediaVariants } from "../../src/server/editorial/schema";
import {
  approval,
  publication,
  publishingJob,
  notification,
  workflowEvent,
} from "../../src/server/editorial/workflow-schema";
import {
  saveArticle,
  readArticle,
  articleAction,
} from "../../src/server/editorial/articles";
import {
  workflowDetails,
  workflowMutation,
} from "../../src/server/editorial/workflow";
import {
  saveAssignment,
  workflowWorkspace,
  personalWorkflow,
} from "../../src/server/editorial/workspace";
import {
  publishedContent,
  publishedRedirect,
  sitemapArticles,
  deliveryChanges,
} from "../../src/server/editorial/published";
import {
  claimPublication,
  executePublication,
  runPublicationCycle,
  retryDelay,
} from "../../src/server/editorial/worker";
import { getEditorialActor } from "../../src/server/editorial/policy";
import { articleInput } from "../../src/lib/editorial/content";
import { localDateTime } from "../../src/lib/editorial/workflow";
import { uploadMedia, updateMedia } from "../../src/server/editorial/media";
import { runImageCycle } from "../../src/server/editorial/variants";
import { publicImageResponse, publicVariantResponse } from "../../src/server/editorial/public-media";
import { getVariant, putVariant } from "../../src/server/editorial/storage";
import { sitemapParts, sitemapXml } from "../../src/server/search-inventory";
import { serializeSchema } from "../../src/server/search-schema";
import {
  performWebsiteCommand,
  websitePreview,
  websiteWorkspace,
} from "../../src/server/website";
import {
  GET,
  POST,
} from "../../src/app/admin/api/workflow/[...operation]/route";
if (
  process.env.DEPLOYMENT_ENV !== "test" ||
  !process.env.POSTGRES_DB?.startsWith("identity_spec_")
)
  throw new Error("Fresh isolated database required");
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
test("editorial publication lifecycle and durable worker boundaries", async (t) => {
  let owner: CookieJar, writer: CookieJar, editor: CookieJar;
  let categoryId: string, authorId: string, writerId: string, editorId: string;
  const readyBody = {
    type: "doc" as const,
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Original reporting." }],
      },
    ],
  };
  async function make(jar: CookieJar, title: string, ready = true) {
    return saveArticle(
      headers(jar),
      null,
      articleInput.parse({
        title,
        slug: title.toLowerCase().replaceAll(" ", "-"),
        categoryId,
        body: ready
          ? readyBody
          : { type: "doc", content: [{ type: "paragraph" }] },
        authors: ready ? [{ id: authorId, contribution: "Written by" }] : [],
      }),
      null,
    );
  }
  async function act(
    jar: CookieJar,
    id: string,
    action: string,
    extra: Record<string, unknown> = {},
  ) {
    const data = await workflowDetails(headers(jar), id);
    return workflowMutation(headers(jar), {
      articleId: id,
      articleVersion: data.articleVersion,
      workflowVersion: data.version,
      action,
      ...extra,
    });
  }
  const at = (minutes = 5) =>
    localDateTime(new Date(Date.now() + minutes * 60000), "UTC");
  async function schedule(id: string) {
    await act(owner, id, "schedule", { localTime: at(), timeZone: "UTC" });
    const [job] = await db
      .select()
      .from(publishingJob)
      .where(eq(publishingJob.articleId, id));
    return job;
  }
  await t.test(
    "MFA staff and editorial seeds initialize without public demo content",
    async () => {
      await seedEditorial();
      owner = await enroll("owner");
      writer = await enroll("writer");
      editor = await enroll("editor");
      writerId = (await getEditorialActor(headers(writer))).user.id;
      editorId = (await getEditorialActor(headers(editor))).user.id;
      [{ id: categoryId }] = await db
        .select({ id: collection.id })
        .from(collection)
        .where(eq(collection.kind, "category"))
        .limit(1);
      authorId = randomUUID();
      await db.insert(author).values({
        id: authorId,
        name: "Independent reporter",
        slug: "independent-reporter",
      });
      assert.equal((await publishedContent()).length, 0);
    },
  );
  let directId: string;
  await t.test(
    "incomplete drafts save but fail mandatory readiness; writers cannot publish",
    async () => {
      const draft = await make(owner, "Incomplete readiness", false);
      assert(
        (await workflowDetails(headers(owner), draft.id)).readiness.blockers
          .length >= 2,
      );
      await assert.rejects(
        act(owner, draft.id, "publish"),
        (e) => (e as { code: string }).code === "readiness",
      );
      const own = await make(writer, "Writer direct denial");
      await assert.rejects(act(writer, own.id, "publish"));
      assert.equal((await publishedContent({ id: own.id })).length, 0);
    },
  );
  await t.test(
    "owner directly publishes exact revision with frozen public metadata",
    async () => {
      const draft = await make(owner, "Owner direct publication");
      directId = draft.id;
      await act(owner, directId, "publish");
      const [edition] = await publishedContent({ id: directId });
      assert.equal(edition.title, "Owner direct publication");
      assert.ok((await (await rss()).text()).includes(edition.url));
      assert.equal(sitemapParts(3, 2), 2);
      const inventory = sitemapXml([{ path: "/latest?a=1&b=2" }, { path: "/latest?a=1&b=2" }]);
      assert.equal((inventory.match(/<loc>/g) ?? []).length, 1);
      assert(inventory.includes("a=1&amp;b=2"));
      const hostile = "</script>" + String.fromCharCode(0x2028);
      const encoded = serializeSchema({ value: hostile });
      assert(!encoded.includes("</script>"));
      assert(!encoded.includes(String.fromCharCode(0x2028)));
      assert.deepEqual(JSON.parse(encoded), { value: hostile });
      assert.equal(
        (await sitemapArticles()).some((row) => row.slug === edition.slug),
        edition.seo.index,
      );
      assert.equal(
        (await publishedContent({ term: "Owner direct publication" }))[0].id,
        directId,
      );
      assert.equal(
        (
          await publishedContent({
            archive: { kind: "authors", slug: edition.authors[0].slug },
          })
        )[0].id,
        directId,
      );
      assert.equal(
        (
          await publishedContent({ preferred: ["missing-slug", edition.slug] })
        )[0].id,
        directId,
      );
      assert.equal(edition.authors[0].name, "Independent reporter");
      assert(!JSON.stringify(edition).includes("createdBy"));
      assert(!JSON.stringify(edition).includes("canonicalReason"));
      assert.equal(
        (await workflowDetails(headers(owner), directId)).availability,
        "published",
      );
      await db
        .update(author)
        .set({ name: "Updated byline" })
        .where(eq(author.id, authorId));
      assert.equal(
        (await publishedContent({ id: directId }))[0].authors[0].name,
        "Independent reporter",
      );
    },
  );
  await t.test("responsive conditional requests recheck current published references", async () => {
    const original = await sharp({ create: {
      width: 800, height: 500, channels: 3, background: "#345852",
    } }).png().toBuffer();
    const { id } = await uploadMedia(headers(owner), original, "variant-test.png");
    await updateMedia(headers(owner), id, {
      name: "Variant test", alt: "Plain green test image", caption: "", credit: "Test fixture",
      sourceUrl: "", license: "Synthetic test", rights: "Created for local checks", folderId: null,
    });
    assert.deepEqual((await Promise.all([runImageCycle(id), runImageCycle(id)])).sort(), ["idle", "ready"]);
    async function edition(title: string) {
      const saved = await saveArticle(headers(owner), null, articleInput.parse({
        title, slug: title.toLowerCase().replaceAll(" ", "-"), categoryId, body: readyBody,
        authors: [{ id: authorId, contribution: "Written by" }], featuredImageId: id,
      }), null);
      await act(owner, saved.id, "publish");
      return saved.id;
    }
    const url = "https://public.identity.test/media/" + id + "/v1-480.avif";
    const deliver = (etag?: string, method = "GET", variant = "v1-480.avif", range?: string) => {
      const conditions = new Headers();
      if (etag) conditions.set("If-None-Match", etag);
      if (range) conditions.set("Range", range);
      return publicVariantResponse(new Request(url, { method, headers: conditions }), id, variant);
    };
    assert.equal((await deliver("*")).status, 404);
    const first = await edition("Variant reference first");
    const second = await edition("Variant reference second");
    const response = await deliver();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/avif");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const etag = response.headers.get("etag");
    assert.ok(etag);
    const [manifest] = await db.select().from(mediaVariants).where(eq(mediaVariants.assetId, id));
    const entry = manifest.items.find(({ width, format }) => width === 480 && format === "avif");
    assert.ok(entry);
    const bytes = await getVariant(id, entry);
    assert.equal((await response.arrayBuffer()).byteLength, entry.bytes);
    const partial = await deliver(undefined, "GET", "v1-480.avif", "bytes=0-15");
    assert.equal(partial.status, 200);
    assert.equal((await partial.arrayBuffer()).byteLength, bytes.byteLength);
    const head = await deliver(undefined, "HEAD");
    assert.equal(head.status, 200);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    assert.equal((await deliver(etag)).status, 304);
    assert.equal((await deliver("*", "GET", "v1-481.avif")).status, 404);
    await putVariant(id, entry, new Uint8Array(bytes.byteLength));
    try {
      const corrupt = await deliver(etag);
      assert.equal(corrupt.status, 503);
      assert.equal(corrupt.headers.get("cache-control"), "private, no-store");
      assert.equal((await publicImageResponse(id, "display")).status, 200);
    } finally {
      await putVariant(id, entry, bytes);
    }
    await act(owner, first, "unpublish");
    assert.equal((await deliver(etag)).status, 304);
    await act(owner, second, "unpublish");
    assert.equal((await deliver(etag, "HEAD", "v1-480.avif", "bytes=0-15")).status, 404);
    assert.equal((await deliver(etag)).status, 404);
    assert.equal((await publicImageResponse(id, "thumb")).status, 404);
  });
  await t.test(
    "autosaving working content cannot alter the published edition",
    async () => {
      const current = await readArticle(headers(owner), directId);
      const published = (await publishedContent({ id: directId }))[0];
      await saveArticle(
        headers(owner),
        directId,
        {
          ...current.snapshot,
          title: "Private working update",
          slug: "private-working-slug",
        },
        current.version,
        "autosave",
        randomUUID(),
      );
      assert.deepEqual(
        (await publishedContent({ id: directId }))[0],
        published,
      );
      assert.equal(
        (await workflowDetails(headers(owner), directId)).state,
        "draft",
      );
      assert.equal(
        (await publishedContent({ slug: "private-working-slug" })).length,
        0,
      );
      assert.equal(await publishedRedirect("private-working-slug"), null);
      assert.equal(
        (await publishedContent({ term: "Private working update" })).length,
        0,
      );
      assert.ok(!(await (await rss()).text()).includes("private-working-slug"));
      assert.ok(
        !(await sitemapArticles()).some(
          (row) => row.slug === "private-working-slug",
        ),
      );
    },
  );
  await t.test(
    "republishing changes public snapshot, preserves first date and exposes only published redirects",
    async () => {
      const before = (await publishedContent({ id: directId }))[0];
      await act(owner, directId, "publish");
      const after = (await publishedContent({ id: directId }))[0];
      assert.equal(after.title, "Private working update");
      assert.ok((await (await rss()).text()).includes(after.url));
      assert.equal(
        (await publishedContent({ term: "Private working update" }))[0].id,
        directId,
      );
      assert.equal(after.publishedAt, before.publishedAt);
      assert(after.modifiedAt >= before.modifiedAt);
      assert.equal((await publishedRedirect(before.slug))?.url, after.url);
      const count = (
        await db
          .select()
          .from(publication)
          .where(eq(publication.articleId, directId))
      ).length;
      assert.equal(count, 2);
    },
  );
  let reviewId: string;
  await t.test(
    "writer submits; exact submitted revision is edit-locked and invalid transitions fail",
    async () => {
      reviewId = (await make(writer, "Independent review story")).id;
      await assert.rejects(act(editor, reviewId, "approve"));
      await act(writer, reviewId, "submit");
      const current = await readArticle(headers(writer), reviewId);
      await assert.rejects(
        saveArticle(
          headers(writer),
          reviewId,
          { ...current.snapshot, title: "Forbidden autosave" },
          current.version,
          "autosave",
          randomUUID(),
        ),
      );
      assert.equal(
        (await workflowWorkspace(headers(editor), "review")).rows.some(
          (r) => r.id === reviewId,
        ),
        true,
      );
    },
  );
  await t.test(
    "assignment validates reviewers, separates staff from public attribution and notifies owners",
    async () => {
      await assert.rejects(
        saveAssignment(headers(owner), {
          articleId: reviewId,
          version: 0,
          writerId,
          reviewerId: writerId,
          collaborators: [],
          description: "Private task brief",
          priority: "high",
          status: "open",
          deadlineLocal: at(60),
          timeZone: "UTC",
        }),
      );
      await saveAssignment(headers(owner), {
        articleId: reviewId,
        version: 0,
        writerId,
        reviewerId: editorId,
        collaborators: [],
        description: "Private task brief",
        priority: "high",
        status: "open",
        deadlineLocal: at(60),
        timeZone: "UTC",
      });
      const tasks = await workflowWorkspace(headers(writer), "tasks");
      assert(tasks.rows.some((r) => r.id === reviewId));
      const notices = await workflowWorkspace(headers(writer), "notifications");
      assert(notices.unread > 0);
      await assert.rejects(
        personalWorkflow(headers(editor), {
          action: "read-notification",
          id: notices.notices[0].id,
        }),
      );
      await personalWorkflow(headers(writer), {
        action: "read-notification",
        all: true,
      });
      assert.equal(
        (await workflowWorkspace(headers(writer), "notifications")).unread,
        0,
      );
      assert.equal(
        (await readArticle(headers(writer), reviewId)).snapshot.authors[0].id,
        authorId,
      );
    },
  );
  await t.test(
    "requested changes, resubmission, private notes and independent approval persist",
    async () => {
      await act(editor, reviewId, "take-review");
      await act(editor, reviewId, "request-changes", {
        note: "Please verify the original source.",
      });
      const current = await readArticle(headers(writer), reviewId);
      await saveArticle(
        headers(writer),
        reviewId,
        { ...current.snapshot, subtitle: "Source verified" },
        current.version,
      );
      await act(writer, reviewId, "submit");
      await act(writer, reviewId, "note", {
        note: "Private source contact must stay internal",
      });
      await act(editor, reviewId, "approve");
      await assert.rejects(act(editor, reviewId, "publish"));
      await act(owner, reviewId, "publish");
      assert.equal(
        (await publishedContent({ id: reviewId }))[0].subtitle,
        "Source verified",
      );
      assert(
        !JSON.stringify(await publishedContent({ id: reviewId })).includes(
          "Private source contact",
        ),
      );
      assert(
        (await workflowDetails(headers(writer), reviewId)).history.some(
          (e) => e.kind === "request-changes",
        ),
      );
    },
  );
  await t.test(
    "self-approval is denied and concurrent workflow versions cannot both commit",
    async () => {
      const own = (await make(editor, "Self approval boundary")).id;
      await act(editor, own, "submit");
      await assert.rejects(
        act(editor, own, "approve"),
        (e) => (e as { code: string }).code === "self-approval",
      );
      const current = await workflowDetails(headers(owner), directId);
      const command = {
        articleId: directId,
        articleVersion: current.articleVersion,
        workflowVersion: current.version,
        action: "note",
        note: "Concurrent version check",
      };
      const results = await Promise.allSettled([
        workflowMutation(headers(owner), command),
        workflowMutation(headers(owner), command),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    },
  );
  await t.test(
    "editing approved work clears current approval and requires reapproval",
    async () => {
      const id = (await make(writer, "Approval invalidation")).id;
      await act(writer, id, "submit");
      await act(editor, id, "approve");
      const current = await readArticle(headers(writer), id);
      await saveArticle(
        headers(writer),
        id,
        { ...current.snapshot, subtitle: "Changed after approval" },
        current.version,
      );
      const state = await workflowDetails(headers(writer), id);
      assert.equal(state.approvalId, null);
      assert.equal(state.state, "draft");
      await assert.rejects(act(editor, id, "publish"));
    },
  );
  let scheduledId: string, scheduledJob: typeof publishingJob.$inferSelect;
  await t.test(
    "schedules are UTC durable jobs and future work cannot publish early",
    async () => {
      scheduledId = (await make(owner, "Pinned scheduled story")).id;
      scheduledJob = await schedule(scheduledId);
      assert.equal(scheduledJob.state, "pending");
      assert.equal(await claimPublication(new Date()), null);
      assert.equal((await publishedContent({ id: scheduledId })).length, 0);
      assert(
        (
          await workflowWorkspace(headers(owner), "calendar", {
            date: scheduledJob.runAt.toISOString().slice(0, 10),
          })
        ).events.some(
          (e) => e.articleId === scheduledId && e.kind === "Publication",
        ),
      );
    },
  );
  await t.test(
    "scheduled revisions remain immutable while newer working content saves",
    async () => {
      const current = await readArticle(headers(owner), scheduledId);
      await saveArticle(
        headers(owner),
        scheduledId,
        { ...current.snapshot, title: "Newer private scheduled draft" },
        current.version,
        "autosave",
        randomUUID(),
      );
      const [approved] = await db
        .select()
        .from(approval)
        .where(eq(approval.id, scheduledJob.approvalId));
      assert.equal(approved.document.title, "Pinned scheduled story");
      const clock = () => new Date(scheduledJob.runAt.getTime() + 1000);
      const result = await runPublicationCycle({ clock });
      assert.equal(result.published, true);
      assert.equal(
        (await publishedContent({ id: scheduledId }, clock()))[0].title,
        "Pinned scheduled story",
      );
      assert.equal(
        (await workflowDetails(headers(owner), scheduledId)).state,
        "draft",
      );
    },
  );
  await t.test(
    "concurrent claims, expired leases and stale fencing prevent duplicate publication",
    async () => {
      const id = (await make(owner, "Fenced worker story")).id;
      const job = await schedule(id);
      const now = new Date(job.runAt.getTime() + 1000);
      const claims = await Promise.all([
        claimPublication(now, 1000),
        claimPublication(now, 1000),
      ]);
      assert.equal(claims.filter(Boolean).length, 1);
      const abandoned = claims.find(Boolean)!;
      const recovered = await claimPublication(
        new Date(now.getTime() + 1100),
        60000,
      );
      assert.equal(recovered?.id, abandoned.id);
      assert.notEqual(recovered?.claimToken, abandoned.claimToken);
      assert.equal(
        (
          await executePublication(abandoned, {
            clock: () => new Date(now.getTime() + 1200),
          })
        ).published,
        false,
      );
      assert.equal(
        (
          await executePublication(recovered!, {
            clock: () => new Date(now.getTime() + 1200),
          })
        ).published,
        true,
      );
      assert.equal(
        (
          await executePublication(recovered!, {
            clock: () => new Date(now.getTime() + 1200),
          })
        ).published,
        false,
      );
      assert.equal(
        (
          await db
            .select()
            .from(publication)
            .where(eq(publication.jobId, job.id))
        ).length,
        1,
      );
    },
  );
  await t.test(
    "transient failures back off, stay bounded and emit one final failure notification",
    async () => {
      const id = (await make(owner, "Bounded retry story")).id;
      let job = await schedule(id);
      let now = new Date(job.runAt.getTime() + 1000);
      for (let attempt = 1; attempt <= 5; attempt++) {
        const claimed = await claimPublication(now);
        assert.equal(claimed?.attempts, attempt);
        await executePublication(claimed!, {
          clock: () => now,
          verifyObjects: async () => {
            throw new Error("Injected unavailable storage");
          },
        });
        [job] = await db
          .select()
          .from(publishingJob)
          .where(eq(publishingJob.id, job.id));
        assert.equal(job.state, attempt === 5 ? "failed" : "pending");
        if (attempt < 5) {
          assert.equal(await claimPublication(now), null);
          assert.equal(
            job.nextAttemptAt.getTime() - now.getTime(),
            retryDelay(attempt),
          );
          now = new Date(job.nextAttemptAt.getTime() + 1);
        }
      }
      assert.equal((await publishedContent({ id })).length, 0);
      const events = await db
        .select()
        .from(workflowEvent)
        .where(eq(workflowEvent.articleId, id));
      const retries = events.filter((e) => e.kind === "publication-retry");
      for (const event of retries)
        assert.equal(
          (
            await db
              .select()
              .from(notification)
              .where(eq(notification.eventId, event.id))
          ).length,
          0,
        );
      assert.equal(
        events.filter((e) => e.kind === "publication-failed").length,
        1,
      );
      await act(owner, id, "retry-job", { jobId: job.id });
      await act(owner, id, "cancel-schedule", { jobId: job.id });
    },
  );
  await t.test(
    "rescheduling and cancellation fence active claims; unpublish and archive cancel pending jobs",
    async () => {
      const id = (await make(owner, "Cancelled schedule story")).id;
      const job = await schedule(id);
      const now = new Date(job.runAt.getTime() + 1000);
      const claimed = await claimPublication(now);
      await act(owner, id, "reschedule", {
        jobId: job.id,
        localTime: at(20),
        timeZone: "UTC",
      });
      assert.equal(
        (await executePublication(claimed!, { clock: () => now })).published,
        false,
      );
      await act(owner, id, "cancel-schedule", { jobId: job.id });
      assert.equal(
        await claimPublication(new Date(now.getTime() + 3600000)),
        null,
      );
      await act(owner, directId, "schedule", {
        localTime: at(),
        timeZone: "UTC",
      });
      const [previous] = await publishedContent({ id: directId });
      await act(owner, directId, "unpublish");
      assert.ok(!(await (await rss()).text()).includes(previous.url));
      assert.ok(
        !(await sitemapArticles()).some((row) => row.slug === previous.slug),
      );
      assert.ok(
        !(await publishedContent({ term: previous.title })).some(
          (row) => row.id === directId,
        ),
      );
      assert.ok(
        !(await publishedContent({ preferred: [previous.slug] })).some(
          (row) => row.id === directId,
        ),
      );
      assert.equal((await publishedContent({ id: directId })).length, 0);
      await act(owner, id, "schedule", { localTime: at(), timeZone: "UTC" });
      const current = await readArticle(headers(owner), id);
      await articleAction(headers(owner), {
        action: "archive",
        ids: [id],
        versions: { [id]: current.version },
      });
      assert.equal(
        (await workflowDetails(headers(owner), id)).state,
        "archived",
      );
      assert.equal(
        await claimPublication(new Date(now.getTime() + 3600000)),
        null,
      );
    },
  );
  await t.test(
    "invalidated approval and suspended scheduling authority fail permanently",
    async () => {
      const invalidId = (await make(owner, "Invalidated approval job")).id;
      const invalidJob = await schedule(invalidId);
      await db
        .update(approval)
        .set({ invalidatedAt: new Date() })
        .where(eq(approval.id, invalidJob.approvalId));
      const result = await runPublicationCycle({
        clock: () => new Date(invalidJob.runAt.getTime() + 1000),
      });
      assert.equal(result.published, false);
      const [failed] = await db
        .select()
        .from(publishingJob)
        .where(eq(publishingJob.id, invalidJob.id));
      assert.equal(failed.state, "failed");
      assert.equal(failed.attempts, 1);
      const administrator = await enroll("administrator");
      const id = (await make(administrator, "Suspended publisher job")).id;
      await act(administrator, id, "schedule", {
        localTime: at(),
        timeZone: "UTC",
      });
      const [job] = await db
        .select()
        .from(publishingJob)
        .where(eq(publishingJob.articleId, id));
      const ownerId = (await getEditorialActor(headers(administrator))).user.id;
      await db
        .update(staffUser)
        .set({ suspended: true })
        .where(eq(staffUser.id, ownerId));
      try {
        const denied = await runPublicationCycle({
          clock: () => new Date(job.runAt.getTime() + 1000),
        });
        assert.equal(denied.code, "publisher-ineligible");
        const [blocked] = await db
          .select()
          .from(publishingJob)
          .where(eq(publishingJob.id, job.id));
        assert.equal(blocked.state, "failed");
        assert.equal(blocked.attempts, 1);
        assert.equal((await publishedContent({ id })).length, 0);
      } finally {
        await db
          .update(staffUser)
          .set({ suspended: false })
          .where(eq(staffUser.id, ownerId));
      }
    },
  );
  await t.test(
    "real least-privilege worker process recovers overdue jobs after restart",
    async () => {
      const id = (await make(owner, "Actual worker process")).id;
      const job = await schedule(id);
      await db
        .update(publishingJob)
        .set({
          runAt: new Date(Date.now() - 60000),
          nextAttemptAt: new Date(Date.now() - 60000),
        })
        .where(eq(publishingJob.id, job.id));
      const workerEnv: NodeJS.ProcessEnv = {
        ...process.env,
        POSTGRES_USER: process.env.WORKER_DB_USER,
        POSTGRES_PASSWORD: process.env.WORKER_DB_PASSWORD,
      };
      delete workerEnv.MIGRATION_PASSWORD;
      delete workerEnv.POSTGRES_BOOTSTRAP_PASSWORD;
      delete workerEnv.BETTER_AUTH_SECRET;
      delete workerEnv.TRUSTED_PROXY_TOKEN;
      const run = () =>
        spawnSync(
          process.execPath,
          [
            "--conditions=react-server",
            "--import",
            "tsx",
            "scripts/publishing-worker.ts",
            "--once",
          ],
          { env: workerEnv, encoding: "utf8", timeout: 20000 },
        );
      const first = run();
      assert.equal(first.status, 0, first.stdout + first.stderr);
      assert.equal((await publishedContent({ id })).length, 1);
      const second = run();
      assert.equal(second.status, 0, second.stdout + second.stderr);
      assert.equal(
        (
          await db
            .select()
            .from(publication)
            .where(eq(publication.jobId, job.id))
        ).length,
        1,
      );
    },
  );
  await t.test(
    "delivery cursor preserves timestamp ties and database microseconds",
    async () => {
      const expected = Array.from({ length: 4 }, () => randomUUID());
      for (const id of expected)
        await getPool().query(
          "INSERT INTO editorial_delivery_event(id,article_id,kind,slug,created_at) VALUES($1,$2,'updated','cursor-contract',$3::timestamptz)",
          [id, directId, "2099-01-01T00:00:00.123456Z"],
        );
      let cursor = {
        at: "2099-01-01T00:00:00.123455Z",
        id: "00000000-0000-4000-8000-000000000000",
      };
      const seen: string[] = [];
      for (let page = 0; page < 3; page++) {
        const batch = await deliveryChanges(cursor, 2);
        for (const row of batch) {
          seen.push(row.id);
          assert.equal(row.createdAt, "2099-01-01T00:00:00.123456Z");
        }
        const last = batch.at(-1);
        if (last) cursor = { at: last.createdAt, id: last.id };
      }
      assert.deepEqual(seen.sort(), expected.sort());
    },
  );
  await t.test(
    "worker credentials deny identity secrets, sessions, migrations and content writes",
    async () => {
      const pool = new pg.Pool({
        host: "db",
        database: process.env.POSTGRES_DB,
        user: process.env.WORKER_DB_USER,
        password: process.env.WORKER_DB_PASSWORD,
      });
      try {
        for (const statement of [
          "SELECT * FROM staff_session",
          "SELECT email FROM staff_user",
          "SELECT * FROM staff_two_factor",
          "SELECT * FROM drizzle.__drizzle_migrations",
          "UPDATE editorial_article SET title='bypass'",
          "CREATE TABLE public.worker_forbidden(id int)",
          "DELETE FROM editorial_publication",
        ]) {
          await assert.rejects(pool.query(statement), statement);
        }
      } finally {
        await pool.end();
      }
    },
  );
  await t.test(
    "workflow HTTP endpoints enforce hostname, session, origin and bulk item boundaries",
    async () => {
      const invoke = async (h: Headers, operation: string, body: unknown) => {
        h.set("content-type", "application/json");
        return POST(
          new Request("https://admin.identity.test/api/workflow/" + operation, {
            method: "POST",
            headers: h,
            body: JSON.stringify(body),
          }),
          { params: Promise.resolve({ operation: [operation] }) },
        );
      };
      assert.equal(
        (
          await invoke(headers(), "personal", {
            action: "time-zone",
            timeZone: "UTC",
          })
        ).status,
        401,
      );
      const evil = headers(owner);
      evil.set("origin", "https://public.identity.test");
      assert.equal(
        (
          await invoke(evil, "personal", {
            action: "time-zone",
            timeZone: "UTC",
          })
        ).status,
        403,
      );
      const wrong = headers(owner);
      wrong.set("x-forwarded-host", "public.identity.test");
      assert.equal(
        (
          await invoke(wrong, "personal", {
            action: "time-zone",
            timeZone: "UTC",
          })
        ).status,
        403,
      );
      const current = await workflowDetails(headers(writer), reviewId);
      const bulk = await invoke(headers(writer), "bulk", {
        action: "submit",
        items: [
          {
            articleId: reviewId,
            articleVersion: current.articleVersion,
            workflowVersion: current.version,
          },
          { articleId: randomUUID(), articleVersion: 1, workflowVersion: 0 },
        ],
      });
      assert.equal(bulk.status, 200);
      assert.equal(
        (await bulk.json()).results.every((r: { ok: boolean }) => !r.ok),
        true,
      );
      const eligible = (await make(writer, "Partial bulk submission")).id;
      const saved = await workflowDetails(headers(writer), eligible);
      const partial = await invoke(headers(writer), "bulk", {
        action: "submit",
        items: [
          {
            articleId: eligible,
            articleVersion: saved.articleVersion,
            workflowVersion: saved.version,
          },
          { articleId: directId, articleVersion: 1, workflowVersion: 0 },
        ],
      });
      assert.deepEqual(
        (await partial.json()).results.map(
          (result: { ok: boolean }) => result.ok,
        ),
        [true, false],
      );
      assert.equal(
        (await invoke(headers(owner), "bulk", { action: "publish", items: [] }))
          .status,
        400,
      );
      const response = await GET(
        new Request(
          "https://admin.identity.test/api/workflow/workspace?screen=tasks",
          { headers: headers(writer) },
        ),
        { params: Promise.resolve({ operation: ["workspace"] }) },
      );
      assert.equal(response.status, 200);
      await assert.rejects(workflowWorkspace(headers(writer), "jobs"));
      await assert.rejects(
        workflowWorkspace(headers(writer), "tasks", { status: "team" }),
      );
    },
  );
  await t.test(
    "website drafts retain live data, reject stale updates and publish independent page revisions",
    async () => {
      const auth = headers(owner, "/api/site");
      const state = await websiteWorkspace(auth);
      await assert.rejects(websiteWorkspace(headers(writer, "/api/site")));
      await assert.rejects(
        performWebsiteCommand(headers(writer, "/api/site"), {
          action: "save",
          revision: state.revision,
          draft: state.live,
        }),
      );
      const wrong = new Headers(auth);
      wrong.set("origin", "https://public.identity.test");
      await assert.rejects(
        performWebsiteCommand(wrong, {
          action: "save",
          revision: state.revision,
          draft: state.live,
        }),
      );
      const website = {
        ...state.live,
        tagline: "Isolated website configuration",
      };
      const results = await Promise.allSettled([
        performWebsiteCommand(auth, {
          action: "save",
          revision: state.revision,
          draft: website,
        }),
        performWebsiteCommand(auth, {
          action: "save",
          revision: state.revision,
          draft: website,
        }),
      ]);
      assert.equal(
        results.filter((result) => result.status === "fulfilled").length,
        1,
      );
      const saved = await websiteWorkspace(auth);
      assert.equal(saved.live.tagline, state.live.tagline);
      assert.equal(saved.draft?.tagline, website.tagline);
      assert.equal(
        (await websitePreview(auth, saved.revision, false)).config.tagline,
        website.tagline,
      );
      await assert.rejects(websitePreview(auth, saved.revision + 1, false));
      const page = saved.pages.find((row) => row.live.key === "about")!;
      const pending = await performWebsiteCommand(auth, {
        action: "save-page",
        revision: page.revision,
        page: {
          ...page.live,
          body: "Original institutional text for isolated testing.",
          enabled: true,
        },
      });
      const committed = await performWebsiteCommand(auth, {
        action: "publish",
        revision: saved.revision,
        live: saved.version,
      });
      let current = await websiteWorkspace(auth);
      assert.equal(current.live.tagline, website.tagline);
      assert.equal(
        current.pages.find((row) => row.live.key === "about")?.live.enabled,
        false,
      );
      await performWebsiteCommand(auth, {
        action: "publish-page",
        revision: pending.revision,
        key: "about",
      });
      assert.equal(
        (await websiteWorkspace(auth)).pages.find(
          (row) => row.live.key === "about",
        )?.live.enabled,
        true,
      );
      await assert.rejects(
        performWebsiteCommand(auth, {
          action: "publish",
          revision: saved.revision,
          live: saved.version,
        }),
      );
      await performWebsiteCommand(auth, {
        action: "restore",
        revision: committed.revision,
        version: state.version,
      });
      current = await websiteWorkspace(auth);
      assert.equal(current.draft?.tagline, state.live.tagline);
      assert.equal(current.live.tagline, website.tagline);
      assert.equal(
        current.pages.find((row) => row.live.key === "about")?.live.enabled,
        true,
      );
      await performWebsiteCommand(auth, {
        action: "discard",
        revision: current.revision,
      });
      const next = await websiteWorkspace(auth);
      assert.equal(next.draft, null);
      assert.equal(next.live.tagline, website.tagline);
      const invalid = {
        ...next.live,
        presentation: { ...next.live.presentation, logo: randomUUID() },
      };
      const invalidDraft = await performWebsiteCommand(auth, {
        action: "save",
        revision: next.revision,
        draft: invalid,
      });
      await assert.rejects(
        performWebsiteCommand(auth, {
          action: "publish",
          revision: invalidDraft.revision,
          live: next.version,
        }),
      );
      assert.equal((await websiteWorkspace(auth)).live.presentation.logo, null);
    },
  );
  await t.test("competing drafts cannot claim another article's active or historical slug", async () => {
    const first = await make(owner, "First slug ownership fixture");
    const second = await make(owner, "Second slug ownership fixture");
    const shared = "contested-slug-ownership-fixture";
    async function rename(id: string, slug: string) {
      const { snapshot, version } = await readArticle(headers(owner), id);
      return saveArticle(headers(owner), id, { ...snapshot, slug }, version);
    }
    const claims = await Promise.allSettled([rename(first.id, shared), rename(second.id, shared)]);
    const winners = claims.flatMap((result) => result.status === "fulfilled" ? [result.value.id] : []);
    assert.equal(winners.length, 1);
    const [winner] = winners;
    const loser = winner === first.id ? second.id : first.id;
    await act(owner, winner, "publish");
    assert.equal((await publishedContent({ slug: shared }))[0]?.id, winner);
    await rename(winner, shared + "-moved");
    await act(owner, winner, "publish");
    await assert.rejects(rename(loser, shared), /reserved by another article/);
    assert.equal((await publishedRedirect(shared))?.url, (await publishedContent({ id: winner }))[0]?.url);
    assert.equal((await publishedContent({ id: loser })).length, 0);
  });
  await t.test("deep archive offsets cover each eligible edition once and adjust after withdrawal", async () => {
    const term = "archive boundary fixture";
    const archiveId = new Set<string>();
    let newestId = "";
    for (let index = 0; index < 41; index++) {
      const item = await make(owner, term + " " + (index + 1));
      await act(owner, item.id, "publish");
      archiveId.add(item.id);
      newestId = item.id;
    }
    const pages = await Promise.all([1, 2, 3, 4].map((page) =>
      publishedContent({ term, page }),
    ));
    assert.deepEqual(pages.map((items) => items.length), [20, 20, 1, 0]);
    assert.deepEqual(new Set(pages.flat().map(({ id }) => id)), archiveId);
    await act(owner, newestId, "unpublish");
    assert.equal((await publishedContent({ term, page: 3 })).length, 0);
  });
});
