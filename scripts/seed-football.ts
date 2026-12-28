export {};
process.env.POSTGRES_USER = process.env.MIGRATION_USER;
process.env.POSTGRES_PASSWORD = process.env.MIGRATION_PASSWORD;
if (!process.env.MIGRATION_PASSWORD)
  throw new Error("Maintenance credentials required");
const { seedFootball } = await import("../src/server/football/seeds");
const { getPool } = await import("../src/server/database");
try {
  console.log(JSON.stringify(await seedFootball()));
} catch {
  console.error(
    "Football definition initialization failed; details suppressed.",
  );
  process.exitCode = 1;
} finally {
  await getPool().end();
}
