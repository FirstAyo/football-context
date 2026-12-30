import { Pool, escapeIdentifier } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";

const pool = new Pool({
  host: process.env.DB_HOST ?? "db",
  database: process.env.POSTGRES_DB,
  user: process.env.MIGRATION_USER ?? "identity_migrator",
  password: process.env.MIGRATION_PASSWORD,
  max: 1,
  connectionTimeoutMillis: 3000,
});
try {
  if (!process.env.MIGRATION_PASSWORD)
    throw new Error("Migration credentials required");
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(740200)");
    const migrations = readMigrationFiles({ migrationsFolder: "./drizzle" });
    const history = await client.query<{ name: string | null }>(
      "SELECT to_regclass('drizzle.__drizzle_migrations') AS name",
    );
    if (history.rows[0].name) {
      const applied = await client.query<{ hash: string; created_at: string }>(
        "SELECT hash, created_at FROM drizzle.__drizzle_migrations",
      );
      for (const entry of applied.rows) {
        const source = migrations.find(
          (migration) => migration.folderMillis === Number(entry.created_at),
        );
        if (!source || source.hash !== entry.hash)
          throw new Error("Applied migration history mismatch");
      }
    }
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    const runtime = escapeIdentifier(
      process.env.POSTGRES_USER ?? "football_context",
    );
    const names = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND (tablename LIKE 'staff_%' OR tablename LIKE 'editorial_%' OR tablename LIKE 'football_%')",
    );
    await client.query("BEGIN");
    try {
      await client.query(`GRANT USAGE ON SCHEMA public TO ${runtime}`);
      for (const { tablename } of names.rows) {
        await client.query(
          `REVOKE ALL ON TABLE ${escapeIdentifier(tablename)} FROM ${runtime}`,
        );
        const grants = [
          "staff_audit",
          "editorial_article_slug",
          "editorial_workflow_event",
          "editorial_publication",
          "editorial_approval_media",
          "editorial_delivery_event",
          "editorial_website_edition",
          "football_publication_hub",
          "football_publication_section",
          "football_publication_fixture",
          "football_alias_event",
        ].includes(tablename)
          ? "SELECT, INSERT"
          : tablename === "editorial_article_revision"
            ? "SELECT, INSERT, DELETE"
            : [
                  "staff_permission",
                  "staff_setup",
                  "football_classification",
                  "football_section_definition",
                  "football_category_suggestion",
                ].includes(tablename)
              ? "SELECT"
              : "SELECT, INSERT, UPDATE, DELETE";
        await client.query(
          `GRANT ${grants} ON TABLE ${escapeIdentifier(tablename)} TO ${runtime}`,
        );
      }
      if (process.env.WORKER_DB_USER) {
        const worker = escapeIdentifier(process.env.WORKER_DB_USER);
        await client.query(`GRANT USAGE ON SCHEMA public TO ${worker}`);
        for (const { tablename } of names.rows) {
          await client.query(
            `REVOKE ALL ON TABLE ${escapeIdentifier(tablename)} FROM ${worker}`,
          );
          const readOnly = [
            "editorial_article",
            "editorial_article_revision",
            "editorial_collection",
            "editorial_author",
            "editorial_media_asset",
            "editorial_approval",
            "editorial_article_author",
            "staff_user_role",
            "staff_role_permission",
            "football_hub",
            "football_hub_section",
            "football_fixture",
            "football_season",
            "football_membership",
          ];
          const insertOnly = [
            "editorial_publication",
            "editorial_workflow_event",
            "editorial_delivery_event",
            "staff_audit",
            "football_publication_hub",
            "football_publication_section",
            "football_publication_fixture",
          ];
          const mutable = [
            "editorial_publishing_job",
            "editorial_workflow",
            "editorial_notification",
            "editorial_worker_heartbeat",
          ];
          if (readOnly.includes(tablename) || tablename === "editorial_task")
            await client.query(
              `GRANT SELECT ON TABLE ${escapeIdentifier(tablename)} TO ${worker}`,
            );
          if (insertOnly.includes(tablename))
            await client.query(
              `GRANT SELECT,INSERT ON TABLE ${escapeIdentifier(tablename)} TO ${worker}`,
            );
          if (mutable.includes(tablename))
            await client.query(
              `GRANT SELECT,INSERT,UPDATE ON TABLE ${escapeIdentifier(tablename)} TO ${worker}`,
            );
          if (tablename === "football_primary")
            await client.query(
              `GRANT SELECT,UPDATE(article_id,pending_article_id,pending_version,pending_by,version,updated_at) ON football_primary TO ${worker}`,
            );
          if (tablename === "editorial_media_variants")
            await client.query(
              `GRANT SELECT,UPDATE ON TABLE editorial_media_variants TO ${worker}`,
            );
        }
        await client.query(
          `GRANT SELECT(id,suspended,email_verified,two_factor_enabled) ON staff_user TO ${worker}`,
        );
      }
      await client.query("COMMIT");
    } catch {
      await client.query("ROLLBACK");
      throw new Error("Runtime grant transaction failed");
    }
    console.log(
      "Versioned migrations applied; restricted runtime grants verified.",
    );
  } finally {
    await client.query("SELECT pg_advisory_unlock(740200)");
    client.release();
  }
} catch {
  console.error(
    "Migration failed. Inspect schema/configuration; secrets are suppressed.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
