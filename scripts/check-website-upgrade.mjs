import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  copyFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { defaults, settingsSchema } from "../src/lib/publication.ts";

if (process.env.DEPLOYMENT_ENV !== "test" || !process.env.MIGRATION_PASSWORD)
  throw new Error("Isolated migration environment required");
const database = "identity_spec_" + randomBytes(8).toString("hex");
const admin = new pg.Pool({
  host: "db",
  database: "postgres",
  user: "foundation_bootstrap",
  password: process.env.POSTGRES_BOOTSTRAP_PASSWORD,
});
const migrator = process.env.MIGRATION_USER;
const phase77 = process.argv.includes("--phase-077");
let client;
try {
  await admin.query(
    "create database " +
      pg.escapeIdentifier(database) +
      " owner " +
      pg.escapeIdentifier(migrator),
  );
  const baseline = mkdtempSync(path.join(tmpdir(), "website-preupgrade-"));
  mkdirSync(path.join(baseline, "meta"));
  const journal = JSON.parse(
    readFileSync("drizzle/meta/_journal.json", "utf8"),
  );
  const legacyEntries = journal.entries.filter((entry) => entry.idx <= 11);
  writeFileSync(
    path.join(baseline, "meta", "_journal.json"),
    JSON.stringify({ ...journal, entries: legacyEntries }),
  );
  for (const entry of legacyEntries)
    copyFileSync(
      "drizzle/" + entry.tag + ".sql",
      path.join(baseline, entry.tag + ".sql"),
    );
  client = new pg.Pool({
    host: "db",
    database,
    user: migrator,
    password: process.env.MIGRATION_PASSWORD,
  });
  await migrate(drizzle(client), { migrationsFolder: baseline });
  const config = settingsSchema.parse({
    ...defaults("Isolated existing brand"),
    tagline: "Existing custom tagline",
    sections: defaults("Isolated existing brand").sections.map((row) =>
      row.key === "latest" ? { ...row, enabled: false } : row,
    ),
    pages: defaults("Isolated existing brand").pages.map((row) =>
      row.key === "about"
        ? {
            ...row,
            body: "Existing original institutional page text.",
            enabled: true,
          }
        : row,
    ),
  });
  await client.query(
    "insert into editorial_site_settings(key,version,config) values ('public',7,$1)",
    [JSON.stringify(config)],
  );
  if (phase77) {
    const compatible = journal.entries.find((entry) => entry.idx === 12);
    assert.ok(compatible);
    copyFileSync("drizzle/" + compatible.tag + ".sql", path.join(baseline, compatible.tag + ".sql"));
    writeFileSync(path.join(baseline, "meta", "_journal.json"),
      JSON.stringify({ ...journal, entries: [...legacyEntries, compatible] }));
    await migrate(drizzle(client), { migrationsFolder: baseline });
    const prior = await client.query("select version,config,presentation from editorial_site_settings where key='public'");
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    const upgraded = await client.query("select version,config,presentation from editorial_site_settings where key='public'");
    assert.deepEqual(upgraded.rows, prior.rows);
    const optional = await client.query("select search from editorial_site_settings where key='public'");
    assert.equal(optional.rows[0].search, null);
    const manifest = await client.query("select count(*)::int as total from editorial_media_variants");
    assert.equal(manifest.rows[0].total, 0);
    console.log("PASS: Phase 07.6 live config matched after upgrade; search defaults inherit and no variants were queued.");
  }
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  const {
    rows: [legacy],
  } = await client.query(
    "select version,config,presentation from editorial_site_settings where key='public'",
  );
  assert.equal(legacy.version, 7);
  assert.deepEqual(legacy.config, config);
  assert.equal(legacy.presentation, null);
  const { rows } = await client.query(
    "select version,data from editorial_website_edition where scope='website'",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].version, 7);
  assert.deepEqual(rows[0].data.sections, config.sections);
  assert.equal(rows[0].data.presentation.schemaVersion, 1);
  assert.equal("pages" in rows[0].data, false);
  assert.equal(
    (
      await client.query(
        "select count(*)::int as total from editorial_website_draft",
      )
    ).rows[0].total,
    0,
  );
  console.log(
    "PASS: Phase 07.5 reader fields and institutional text are identical after upgrade and repeat; edition 7 backfilled once and no draft created.",
  );
} catch {
  console.error(
    "Isolated website upgrade rehearsal failed; credential values suppressed.",
  );
  process.exitCode = 1;
} finally {
  await client?.end();
  await admin.end();
}
