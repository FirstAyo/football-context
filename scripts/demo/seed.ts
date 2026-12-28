import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  CookieJar,
  emailText,
  fragmentToken,
  totp,
} from "../../tests/helpers/identity";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";

const env = process.env;
const project = z
  .string()
  .regex(/^reader-demo-[a-f0-9]{12}$/)
  .parse(env.DEMO_PROJECT);
const origin = z
  .string()
  .regex(/^http:\/\/127\.0\.0\.1:\d+$/)
  .parse(env.PUBLIC_ORIGIN);
if (
  env.DEPLOYMENT_ENV !== "local" ||
  env.DB_HOST !== "db" ||
  env.POSTGRES_DB !== "reader_demo" ||
  env.ADMIN_ORIGIN !== origin ||
  env.POSTGRES_USER !== "demo_runtime" ||
  env.MEDIA_S3_BUCKET !== "reader-demo" ||
  env.MEDIA_S3_ENDPOINT !== "http://storage:3900" ||
  env.SMTP_HOST !== "mailpit" ||
  !existsSync("/.dockerenv")
)
  throw Error("Demo only");
const password = z.string().min(40).parse(env.DEMO_PASSWORD);
env.POSTGRES_USER = env.MIGRATION_USER;
env.POSTGRES_PASSWORD = env.MIGRATION_PASSWORD;
const { getPool } = await import("../../src/server/database");
const pool = getPool();
const lock = await pool.connect();
let step = "database guard";
try {
  const guard = await lock.query(
    "select current_database()='reader_demo' and shobj_description(oid,'pg_database')='local reader demonstration only' and pg_try_advisory_lock(70701) as ok from pg_database where datname=current_database()",
  );
  if (!guard.rows[0]?.ok) throw Error("Refusing database");
  const command = z
    .enum(["invite", "seed", "refresh", "check"])
    .parse(process.argv[2]);
  const { editorialDb: db } = await import("../../src/server/editorial/db");
  const { createInvitation, bootstrapOwner } = await import(
    "../../src/server/identity/staff"
  );
  if (command === "invite") {
    await createInvitation(
      "editor-" + crypto.randomUUID().slice(0, 8) + "@demo.test",
      ["owner"],
      null,
    );
    console.log(
      "Open the latest owner invitation at http://127.0.0.1:8026 and complete verification and MFA.",
    );
  } else if (command !== "check") {
    step = "taxonomy";
    await (await import("../../src/server/editorial/seeds")).seedEditorial();
    await (await import("../../src/server/football/seeds")).seedFootball();
    const { user } = await import("../../src/server/identity/schema");
    const email = "publisher@demo.test";
    const auth = (await import("../../src/server/identity/auth")).getAuth();
    const jar = new CookieJar();
    const headers = () =>
      new Headers({
        host: new URL(origin).host,
        origin,
        "x-identity-path": "/admin/articles",
        cookie: jar.header,
      });
    step = "owner";
    const [staff] = await db.select().from(user).where(eq(user.email, email));
    if (!staff)
      await bootstrapOwner({ name: "Demo Publisher", password, email });
    if (!staff?.emailVerified)
      await auth.api.verifyEmail({
        query: {
          token: fragmentToken(
            await emailText(email, "Verify your staff email"),
          ),
        },
      });
    step = "sign in";
    jar.absorb(
      await auth.api.signInEmail({
        body: { email, password },
        headers: headers(),
        asResponse: true,
      }),
    );
    const key = "/demo/" + project + ".mfa";
    if (!staff?.twoFactorEnabled) {
      const res = await auth.api.enableTwoFactor({
        body: { password },
        headers: headers(),
        asResponse: true,
      });
      jar.absorb(res);
      const secret = z
        .string()
        .min(10)
        .parse(new URL((await res.json()).totpURI).searchParams.get("secret"));
      writeFileSync(key, secret, { mode: 0o600 });
    }
    step = "MFA";
    const verified = await auth.api.verifyTOTP({
      body: { code: totp(readFileSync(key, "utf8")), trustDevice: false },
      headers: headers(),
      asResponse: true,
    });
    if (!verified.ok) throw Error("MFA failed");
    jar.absorb(verified);
    step = "content";
    try {
      await (await import("./populate")).populate(headers(), (s) => (step = s));
    } finally {
      await auth.api.signOut({ headers: headers() });
    }
  }
  step = "counts";
  const result =
    await db.execute(sql`select (select count(*) from editorial_article) as articles,
 (select count(*) from editorial_workflow where published_id is not null) as published,
 (select count(*) from football_hub where kind='team') as teams,
 (select count(*) from football_hub where kind='competition') as competitions,
 (select count(*) from football_season) as seasons,(select count(*) from football_fixture) as fixtures,
 (select count(*) from editorial_media_asset) as images,(select count(*) from editorial_author) as authors`);
  console.log(result.rows);
  const { publishedContent, publishedMediaEligibility } = await import(
    "../../src/server/editorial/published"
  );
  const { mediaAsset } = await import("../../src/server/editorial/schema");
  const last = (
    await db
      .select({ id: mediaAsset.id })
      .from(mediaAsset)
      .where(eq(mediaAsset.name, "photo-1559930198-26e8d7f0a4f7.jpg"))
  )[0];
  if (last && (await publishedMediaEligibility(last.id)))
    throw Error("Private image was eligible");
  for (const key of ["draft", "review", "schedule", "withdrawal"]) {
    if (
      (await publishedContent({ slug: "demo-private-" + key + "-rehearsal" }))
        .length
    )
      throw Error("Unexpected private publication");
  }
  console.log(
    "Checked nonpublic article slugs and reserved image",
    Boolean(last),
  );
  const data =
    await db.execute(sql`select p.document->'category'->>'slug' as category,count(*) as count
 from editorial_publication p join editorial_workflow w on w.published_id=p.id group by category order by category`);
  console.log(data.rows);
  const details =
    await db.execute(sql`select (select count(*) from football_membership) as memberships,
 (select count(*) from football_primary where article_id is not null) as primaries,
 (select count(*) from football_featured) as featured,
 (select count(*) from editorial_collection where kind='topic') as topics,
 (select count(*) from editorial_collection where kind='series') as series,
 (select count(distinct published_at::date) from editorial_publication) as dates`);
  console.log(details.rows);
  console.log(
    (
      await db.execute(
        sql`select state,count(*) from editorial_workflow where published_id is null group by state`,
      )
    ).rows,
  );
} catch (error) {
  console.error(
    "Demo stopped at",
    step,
    error instanceof z.ZodError
      ? error.issues.map((i) => [i.path, i.code])
      : error instanceof Error
        ? error.name
        : "failure",
  );
  if (error instanceof Error)
    console.error(
      error.stack
        ?.split("\n")
        .filter((s) => s.includes("/app/src/") || s.includes("/app/scripts/"))
        .slice(0, 3),
    );
  if (error instanceof Error && error.name === "EditorialError")
    console.error(error.message);
  process.exitCode = 1;
} finally {
  lock.release();
  await pool.end();
}
