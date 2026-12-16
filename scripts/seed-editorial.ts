export {};
process.env.POSTGRES_USER = process.env.MIGRATION_USER;
process.env.POSTGRES_PASSWORD = process.env.MIGRATION_PASSWORD;
const { seedEditorial } = await import("../src/server/editorial/seeds");
const { getPool } = await import("../src/server/database");
try {
  await seedEditorial();
  console.log(
    "Idempotent category/topic seeds completed; existing edited records preserved. No articles or authors created.",
  );
} catch {
  console.error(
    "Editorial seed failed; inspect schema/configuration. Secrets suppressed.",
  );
  process.exitCode = 1;
} finally {
  await getPool().end();
}
