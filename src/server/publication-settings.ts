import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getSiteConfig } from "@/lib/site-config";
import { defaults, settingsSchema } from "@/lib/publication";
import { editorialDb } from "./editorial/db";
import { publicationSettings } from "./editorial/schema";

export const loadSettings = cache(async () => {
  const [row] = await editorialDb
    .select()
    .from(publicationSettings)
    .where(eq(publicationSettings.key, "public"))
    .limit(1);
  return row
    ? { version: row.version, config: settingsSchema.parse(row.config) }
    : { version: 0, config: defaults(getSiteConfig(process.env).name) };
});
