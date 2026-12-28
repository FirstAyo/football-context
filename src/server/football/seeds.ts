import "server-only";
import { sql, eq } from "drizzle-orm";
import { editorialDb as db } from "../editorial/db";
import {
  classification,
  sectionDefinition,
  categorySuggestion,
} from "./schema";
import { collection } from "../editorial/schema";
import { recordAudit } from "../identity/audit";
import { hubKinds } from "../../lib/football/contracts";
export const classificationSeeds = {
  competition: [
    ["domestic-league", "Domestic league"],
    ["domestic-cup", "Domestic cup"],
    ["domestic-super-cup", "Domestic super cup"],
    ["continental-club", "Continental club competition"],
    ["international-national", "International national-team competition"],
    ["continental-national", "Continental national-team competition"],
    ["other", "Other competition"],
  ],
  team: [
    ["club", "Club"],
    ["national", "National team"],
  ],
} as const;
export const sectionSeeds = [
  ["overview", "Overview"],
  ["about", "About"],
  ["news", "News"],
  ["match-analysis", "Match Analysis"],
  ["guides", "Guides"],
  ["history", "History & Records"],
  ["transfers", "Transfers"],
  ["injuries", "Injury Updates"],
  ["squad", "Squad Analysis"],
  ["tactics", "Football Tactics"],
] as const;
export const suggestionSeeds: Record<string, string[]> = {
  "football-news": ["news"],
  "transfer-news": ["transfers", "news"],
  "match-analysis": ["match-analysis"],
  "injury-updates": ["injuries", "news"],
  "squad-analysis": ["squad"],
  "football-explained": ["guides", "about"],
  "competition-guides": ["guides"],
  "football-tactics": ["tactics", "match-analysis"],
  "football-history-records": ["history"],
};
export async function seedFootball() {
  return db.transaction(async (tx) => {
    const privilege = await tx.execute<{ allowed: boolean }>(
      sql`SELECT has_table_privilege(current_user,'public.staff_permission','INSERT') AS allowed`,
    );
    if (!privilege.rows[0]?.allowed)
      throw new Error("Maintenance credentials required");
    for (const kind of hubKinds) {
      for (const [key, label] of classificationSeeds[kind])
        await tx
          .insert(classification)
          .values({ kind, key, label })
          .onConflictDoNothing();
      for (const [position, [key, original]] of sectionSeeds.entries()) {
        if (kind === "team" && key === "guides") continue;
        const label =
          key === "about"
            ? kind === "competition"
              ? "About Competition"
              : "About Team"
            : key === "transfers" && kind === "competition"
              ? "Transfer News"
              : original;
        await tx
          .insert(sectionDefinition)
          .values({ kind, key, label, position })
          .onConflictDoNothing();
      }
    }
    const categories = await tx
      .select({ id: collection.id, slug: collection.slug })
      .from(collection)
      .where(eq(collection.kind, "category"));
    for (const category of categories)
      for (const kind of hubKinds)
        for (const [position, key] of (
          suggestionSeeds[category.slug] ?? []
        ).entries()) {
          if (kind === "team" && key === "guides") continue;
          await tx
            .insert(categorySuggestion)
            .values({
              categoryId: category.id,
              kind,
              sectionKey: key,
              position,
            })
            .onConflictDoNothing();
        }
    await recordAudit("football.definitions_initialized", null, null, tx);
    return { classifications: 9, sections: 19, factualRecords: 0 };
  });
}
