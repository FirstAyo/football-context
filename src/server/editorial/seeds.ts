import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { collection } from "./schema";
import { editorialDb as db } from "./db";
import { normalizedName } from "../../lib/editorial/content";
export const categorySeeds = [
  [
    "Football News",
    "football-news",
    "Original reporting on the people, clubs and decisions shaping the game. Follow verified developments with the context behind each story.",
  ],
  [
    "Transfer News",
    "transfer-news",
    "Understand player moves, recruitment priorities and the transfer process. Reports distinguish confirmed deals from attributed speculation.",
  ],
  [
    "Match Analysis",
    "match-analysis",
    "Explore how matches are prepared, played and decided through tactical detail, evidence and clear explanation.",
  ],
  [
    "Injury Updates",
    "injury-updates",
    "Dated, sourced reporting on availability, recovery and the effect of injuries on teams. Updates distinguish confirmed information from uncertainty.",
  ],
  [
    "Squad Analysis",
    "squad-analysis",
    "Examine squad depth, balance, player roles and recruitment needs across a season rather than judging a team on one result.",
  ],
  [
    "Football Explained",
    "football-explained",
    "Accessible explanations of football's rules, terminology, structures and ideas, built for readers who want to understand more.",
  ],
  [
    "Competition Guides",
    "competition-guides",
    "Learn how competitions work, from entry and qualification to formats, tie-breakers and the context behind their rules.",
  ],
  [
    "Football Tactics",
    "football-tactics",
    "Make sense of formations, pressing, possession and movement with practical explanations of how tactical choices affect play.",
  ],
  [
    "Football History & Records",
    "football-history-records",
    "Discover football's history through carefully sourced stories and records, with the dates, definitions and context needed to interpret them.",
  ],
] as const;
export const topicSeeds = [
  [
    "Football Rules",
    "football-rules",
    "Clear explanations of the laws of the game and how they apply to real situations.",
  ],
  [
    "Tactics & Formations",
    "tactics-formations",
    "A learning path through team shape, roles, pressing and patterns of play.",
  ],
  [
    "Competitions & Qualification",
    "competitions-qualification",
    "Understand formats, eligibility and routes into domestic and international competitions.",
  ],
  [
    "Football Statistics",
    "football-statistics",
    "Learn what football measures describe, how they are calculated and where their limitations matter.",
  ],
  [
    "Transfers & Contracts",
    "transfers-contracts",
    "Explore recruitment, transfer windows, registration and the basic structures of player agreements.",
  ],
  [
    "Football Finance",
    "football-finance",
    "Understand football's income, costs and financial rules through sourced educational explanations.",
  ],
  [
    "Player Positions & Roles",
    "player-positions-roles",
    "Learn how player responsibilities differ across positions, systems and phases of play.",
  ],
  [
    "History & Records",
    "history-records",
    "Follow the game's development and learn how historic records are defined and compared.",
  ],
  [
    "Football Regulations",
    "football-regulations",
    "Navigate the distinction between the laws of play and competition, registration and governance rules.",
  ],
  [
    "Football Glossary",
    "football-glossary",
    "Build a useful vocabulary of football terms with concise explanations and links to deeper learning.",
  ],
] as const;
export function seedId(value: string) {
  const bytes = createHash("sha256")
    .update("editorial-seed:" + value)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 80;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export async function seedEditorial() {
  await db.transaction(async (tx) => {
    const privilege = await tx.execute<{ allowed: boolean }>(
      sql`SELECT has_table_privilege(current_user,'public.staff_permission','INSERT') AS allowed`,
    );
    if (!privilege.rows[0]?.allowed)
      throw new Error("Maintenance credentials required");
    for (const [kind, seeds] of [
      ["category", categorySeeds],
      ["topic", topicSeeds],
    ] as const)
      for (const [index, [name, slug, description]] of seeds.entries())
        await tx
          .insert(collection)
          .values({
            id: seedId(kind + ":" + slug),
            kind,
            name,
            normalizedName: normalizedName(name),
            slug,
            description,
            seoTitle: name,
            seoDescription: description.slice(0, 160),
            position: index + 1,
          })
          .onConflictDoNothing();
  });
}
