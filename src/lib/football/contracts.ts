import { z } from "zod";
export const hubKinds = ["competition", "team"] as const;
export type HubKind = (typeof hubKinds)[number];
export const sectionKeys = [
  "overview",
  "about",
  "news",
  "match-analysis",
  "guides",
  "history",
  "transfers",
  "injuries",
  "squad",
  "tactics",
] as const;
export const matchTypes = [
  "general",
  "match-preview",
  "pre-match-analysis",
  "post-match-analysis",
  "match-report",
] as const;
export const fixtureStates = [
  "upcoming",
  "live",
  "completed",
  "postponed",
  "cancelled",
  "archived",
] as const;
export const fixtureTransitions: Record<string, readonly string[]> = {
  upcoming: [
    "upcoming",
    "live",
    "completed",
    "postponed",
    "cancelled",
    "archived",
  ],
  live: ["live", "completed", "postponed", "cancelled", "archived"],
  completed: ["completed", "archived"],
  postponed: ["postponed", "upcoming", "cancelled", "archived"],
  cancelled: ["cancelled", "upcoming", "archived"],
  archived: ["archived"],
};
const distinct = <T>(values: T[]) => new Set(values).size === values.length;
const association = z
  .object({
    id: z.uuid(),
    sections: z.array(z.enum(sectionKeys)).min(1).max(10).refine(distinct),
    mode: z.enum(["manual", "confirmed-suggestion"]),
    primaryAbout: z.boolean().default(false),
    featured: z.boolean().default(false),
  })
  .strict();
const footballFields = z
  .object({
    competitions: z
      .array(association)
      .max(20)
      .refine((values) => distinct(values.map((v) => v.id)))
      .default([]),
    teams: z
      .array(association)
      .max(20)
      .refine((values) => distinct(values.map((v) => v.id)))
      .default([]),
    fixtures: z
      .array(
        z
          .object({
            id: z.uuid(),
            type: z.enum(matchTypes),
            primaryAnalysis: z.boolean().default(false),
          })
          .strict(),
      )
      .max(20)
      .refine((values) => distinct(values.map((v) => v.id)))
      .default([]),
  })
  .strict()
  .superRefine((value, ctx) => {
    for (const [index, fixture] of value.fixtures.entries())
      if (fixture.primaryAnalysis && fixture.type !== "pre-match-analysis")
        ctx.addIssue({
          code: "custom",
          path: ["fixtures", index, "primaryAnalysis"],
          message: "Primary analysis requests require pre-match analysis",
        });
    for (const kind of ["competitions", "teams"] as const)
      for (const [index, hub] of value[kind].entries())
        if (hub.primaryAbout && !hub.sections.includes("about"))
          ctx.addIssue({
            code: "custom",
            path: [kind, index, "primaryAbout"],
            message: "An About request requires the About section",
          });
  });
export const footballInput = footballFields.transform((value) => ({
  ...value,
  competitions: value.competitions
    .map((item) => ({ ...item, sections: [...item.sections].sort() }))
    .sort((a, b) => a.id.localeCompare(b.id)),
  teams: value.teams
    .map((item) => ({ ...item, sections: [...item.sections].sort() }))
    .sort((a, b) => a.id.localeCompare(b.id)),
  fixtures: [...value.fixtures].sort((a, b) => a.id.localeCompare(b.id)),
}));
export type FootballInput = z.infer<typeof footballInput>;
export const emptyFootball = (): FootballInput => ({
  competitions: [],
  teams: [],
  fixtures: [],
});
export type PublishedFootball = {
  competitions: {
    id: string;
    name: string;
    slug: string;
    sections: string[];
  }[];
  teams: { id: string; name: string; slug: string; sections: string[] }[];
  fixtures: { id: string; type: (typeof matchTypes)[number] }[];
};
export const slugKey = z
  .string()
  .trim()
  .min(1)
  .max(140)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const hubInput = z
  .object({
    kind: z.enum(hubKinds),
    name: z.string().trim().min(2).max(160),
    shortName: z.string().trim().max(60).default(""),
    slug: slugKey,
    alternativeNames: z
      .array(z.string().trim().min(1).max(160))
      .max(20)
      .refine(distinct)
      .default([]),
    classification: z.string().max(60),
    governingOrganization: z.string().trim().max(160).default(""),
    region: z.string().trim().max(160).default(""),
    founded: z.string().trim().max(160).default(""),
    stadium: z.string().trim().max(240).default(""),
    description: z.string().trim().max(3000).default(""),
    overview: z.string().trim().max(12000).default(""),
    seoTitle: z.string().trim().max(240).default(""),
    seoDescription: z.string().trim().max(1000).default(""),
    logoId: z.uuid().nullable().default(null),
    coverId: z.uuid().nullable().default(null),
    visible: z.boolean().default(false),
    ready: z.boolean().default(false),
  })
  .strict()
  .refine((v) => !v.ready || v.overview.length > 0, {
    message: "A ready hub needs an original editorial overview",
    path: ["overview"],
  });
export const directoryFilters = z.object({
  q: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  status: z.string().max(32).default("nonarchived"),
  classification: z.string().max(60).default(""),
  competition: z.union([z.uuid(), z.literal("")]).default(""),
  season: z.union([z.uuid(), z.literal("")]).default(""),
  team: z.union([z.uuid(), z.literal("")]).default(""),
  sort: z.enum(["name", "updated", "oldest", "kickoff"]).default("updated"),
});
export const aliasNamespace = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,39}:(development|test|production)$/);
export function validAlias(namespace: string, id: string, deployment: string) {
  if (!aliasNamespace.safeParse(namespace).success) return false;
  const suffix =
    deployment === "local"
      ? "development"
      : deployment === "test"
        ? "test"
        : "production";
  if (!namespace.endsWith(":" + suffix)) return false;
  return namespace.startsWith("greenball360:")
    ? z.uuid().safeParse(id).success
    : /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id);
}
