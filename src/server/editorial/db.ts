import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { getPool } from "../database";
import * as identity from "../identity/schema";
import * as editorial from "./schema";
import * as publishing from "./workflow-schema";
import * as football from "../football/schema";
export const editorialDb = drizzle({
  client: getPool(),
  schema: { ...identity, ...editorial, ...publishing, ...football },
});
export type EditorialDb =
  | typeof editorialDb
  | Parameters<Parameters<typeof editorialDb.transaction>[0]>[0];
