import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import pg from "pg";
if (process.env.DEPLOYMENT_ENV !== "local")
  throw new Error("Local preservation check only");
const pool = new pg.Pool({
  host: "db",
  database: process.env.POSTGRES_DB,
  user: process.env.MIGRATION_USER,
  password: process.env.MIGRATION_PASSWORD,
  max: 1,
});
try {
  const identity = (
    await pool.query(
      "SELECT (SELECT md5(string_agg(row_to_json(u)::text,'' ORDER BY id)) FROM staff_user u) AS users_fingerprint,(SELECT md5(string_agg(row_to_json(s)::text,'' ORDER BY id)) FROM staff_setup s) AS setup_fingerprint,(SELECT count(*)::int FROM staff_user) AS users,(SELECT count(*)::int FROM staff_role) AS roles",
    )
  ).rows[0];
  const path = ".test-fixtures/development-preservation.json";
  if (process.argv.includes("--before")) {
    mkdirSync(".test-fixtures", { recursive: true });
    writeFileSync(path, JSON.stringify(identity), { mode: 0o600 });
    console.log(
      `Captured private preservation fingerprint: ${identity.users} existing staff, ${identity.roles} roles. No account details printed.`,
    );
  } else {
    assert.deepEqual(identity, JSON.parse(readFileSync(path, "utf8")));
    const counts = (
      await pool.query(
        "SELECT (SELECT count(*)::int FROM editorial_article) AS articles,(SELECT count(*)::int FROM editorial_author) AS authors,(SELECT count(*)::int FROM editorial_collection WHERE kind='category') AS categories,(SELECT count(*)::int FROM editorial_collection WHERE kind='topic') AS topics,(SELECT count(*)::int FROM staff_permission) AS permissions,(SELECT count(*)::int FROM drizzle.__drizzle_migrations) AS migrations",
      )
    ).rows[0];
    assert.deepEqual(counts, {
      articles: 0,
      authors: 0,
      categories: 9,
      topics: 10,
      permissions: 42,
      migrations: 9,
    });
    console.log(
      "PASS: existing staff/setup fingerprints unchanged; " +
        JSON.stringify(counts),
    );
  }
} catch {
  console.error("Preservation check failed; no account details printed.");
  process.exitCode = 1;
} finally {
  await pool.end();
}
