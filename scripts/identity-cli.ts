// Maintenance operations use the separate migration identity, never the app's
export {};
// runtime login. Credentials stay in the tools container environment.
process.env.POSTGRES_USER = process.env.MIGRATION_USER;
process.env.POSTGRES_PASSWORD = process.env.MIGRATION_PASSWORD;
const { bootstrapOwner, createInvitation } =
  await import("../src/server/identity/staff");
const { getPool } = await import("../src/server/database");

try {
  let input = "";
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 16384) throw new Error("Input too large");
  }
  const body: unknown = JSON.parse(input);
  if (process.argv[2] === "owner") {
    await bootstrapOwner(body);
    console.log(
      "Owner initialized. Verify email in local capture, then sign in and enroll MFA. Existing setup cannot be repeated.",
    );
  } else if (process.argv[2] === "invite") {
    const { z } = await import("zod");
    const value = z
      .object({ email: z.email(), roles: z.array(z.string()).min(1).max(8) })
      .strict()
      .parse(body);
    await createInvitation(value.email, value.roles, null);
    console.log("Invitation created and delivered. No token printed.");
  } else throw new Error("Unknown operation");
} catch {
  console.error(
    "Identity operation failed or was already completed. No credentials or tokens printed.",
  );
  process.exitCode = 1;
} finally {
  await getPool().end();
}
