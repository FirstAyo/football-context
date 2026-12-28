import pg from "pg";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
if (process.env.DEPLOYMENT_ENV !== "local")
  throw new Error("Local preservation check only");
const pool = new pg.Pool({
  host: "db",
  database: process.env.POSTGRES_DB,
  user: process.env.MIGRATION_USER,
  password: process.env.MIGRATION_PASSWORD,
  max: 1,
});
const file = ".test-fixtures/phase06-preservation.json";
try {
  const names = [
    "staff_user",
    "staff_setup",
    "staff_account",
    "staff_two_factor",
    "editorial_article",
    "editorial_article_revision",
    "editorial_article_source",
    "editorial_article_author",
    "editorial_article_collection",
    "editorial_article_slug",
    "editorial_author",
    "editorial_collection",
    "editorial_media_asset",
    "editorial_media_folder",
    "editorial_media_usage",
    "editorial_approval",
    "editorial_approval_media",
    "editorial_publication",
  ];
  const snapshot = {};
  for (const table of names) {
    const { rows } = await pool.query(
      `SELECT count(*)::int AS count,md5(coalesce(string_agg(row_to_json(t)::text,'' ORDER BY row_to_json(t)::text),'')) AS fingerprint FROM ${pg.escapeIdentifier(table)} t`,
    );
    snapshot[table] = rows[0];
  }
  if (process.argv.includes("--before")) {
    mkdirSync(".test-fixtures", { recursive: true });
    writeFileSync(file, JSON.stringify(snapshot), { mode: 0o600 });
    console.log(
      "Captured Phase 06 private data fingerprints; no account or content details printed.",
    );
  } else {
    assert.deepEqual(snapshot, JSON.parse(readFileSync(file, "utf8")));
    console.log(
      "PASS: pre-existing identity, editorial, revision, publication and media data unchanged.",
    );
  }
  console.log(
    JSON.stringify({
      staff: snapshot.staff_user.count,
      articles: snapshot.editorial_article.count,
      authors: snapshot.editorial_author.count,
      media: snapshot.editorial_media_asset.count,
    }),
  );
} catch {
  console.error(
    "Preservation comparison failed; review legitimate concurrent changes before proceeding. Values suppressed.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
