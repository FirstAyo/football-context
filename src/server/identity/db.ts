import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { getPool } from "../database";
import * as schema from "./schema";

export const db = drizzle({ client: getPool(), schema });
export type IdentityDb =
  typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];
