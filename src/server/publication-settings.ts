import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getSiteConfig } from "@/lib/site-config";
import { defaults, settingsSchema } from "@/lib/publication";
import { initialPresentation, websitePresentation } from "@/lib/website";
import { editorialDb } from "./editorial/db";
import { publicationSettings } from "./editorial/schema";

export const loadSettings = cache(async () => {
  const [row] = await editorialDb
    .select()
    .from(publicationSettings)
    .where(eq(publicationSettings.key, "public"))
    .limit(1);
  return {
    version: row?.version ?? 0,
    config: row
      ? settingsSchema.parse(row.config)
      : defaults(getSiteConfig(process.env).name),
    presentation: row?.presentation
      ? websitePresentation.parse(row.presentation)
      : initialPresentation(),
  };
});
export type ReaderSettings = Awaited<ReturnType<typeof loadSettings>>;
