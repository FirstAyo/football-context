import { defineConfig } from "drizzle-kit";
export default defineConfig({
  schema: ["./src/server/identity/schema.ts", "./src/server/editorial/schema.ts", "./src/server/editorial/workflow-schema.ts", "./src/server/football/schema.ts"],
  out: "./drizzle",
  dialect: "postgresql",
});
