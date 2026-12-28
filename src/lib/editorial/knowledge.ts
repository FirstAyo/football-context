import {
  discoveryUrl,
  queryPage,
  queryText,
  type PublicQuery,
} from "../football/discovery";

export const educationKeys = [
  "football-explained",
  "competition-guides",
  "football-tactics",
  "football-history-records",
] as const;

export type EducationKey = (typeof educationKeys)[number];
export type LearningCollection = "topic" | "series";

export function educationKey(slug: string) {
  return educationKeys.find((key) => key === slug);
}

export function educationPath(key: EducationKey) {
  return key === "football-explained" ? "/" + key : "/category/" + key;
}

export function collectionPath(kind: LearningCollection, slug?: string) {
  const base = kind === "topic" ? "/topics" : "/series";
  return slug ? base + "/" + encodeURIComponent(slug) : base;
}

export function learningQuery(raw: PublicQuery) {
  return {
    q: queryText(raw.q).normalize("NFC"),
    topic: queryText(raw.topic, 140),
    category: educationKey(queryText(raw.category, 140)),
    sort: raw.sort === "updated" ? ("updated" as const) : undefined,
    page: queryPage(raw.page),
  };
}

export type LearningQuery = ReturnType<typeof learningQuery>;
export const learningUrl = (path: string, query: Partial<LearningQuery>) =>
  discoveryUrl(path, query);
