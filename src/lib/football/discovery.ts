export type PublicQuery = Record<string, string | string[] | undefined>;

export function queryText(value: PublicQuery[string], max = 100) {
  return typeof value === "string" &&
    value.length <= max &&
    !/[\p{Cc}]/u.test(value)
    ? value.trim()
    : "";
}

export function queryPage(value: PublicQuery[string]) {
  return typeof value === "string" &&
    /^[1-9]\d{0,3}$/.test(value) &&
    Number(value) <= 1000
    ? Number(value)
    : 1;
}

export function discoveryUrl(
  path: string,
  values: Record<string, string | number | undefined> = {},
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value && (key !== "page" || value !== 1))
      params.set(key, String(value));
  }
  const search = params.toString();
  return search ? path + "?" + search : path;
}

export const analysisTypes = [
  "",
  "pre-match-analysis",
  "post-match-analysis",
] as const;
export type AnalysisType = (typeof analysisTypes)[number];
export function analysisPath(type: AnalysisType) {
  return type === "pre-match-analysis"
    ? "/match-analysis/pre-match"
    : type === "post-match-analysis"
      ? "/match-analysis/post-match"
      : "/match-analysis";
}
export const analysisLabel = (type: AnalysisType) =>
  type === "pre-match-analysis"
    ? "Pre-match"
    : type === "post-match-analysis"
      ? "Post-match"
      : "All analysis";

export const directorySize = 12;

export type AnalysisScope = Record<
  "team" | "competition" | "season" | "date",
  string
> & { type: AnalysisType };
type FixtureFacts = {
  home: string;
  away: string;
  homeSlug: string;
  awaySlug: string;
  competition: string;
  competitionSlug: string;
  seasonName: string;
  seasonKey: string;
  status: string;
  kickoff: string;
};
export function analysisFixture<
  T extends { type: string; facts: FixtureFacts },
>(fixtures: readonly T[], scope?: AnalysisScope) {
  const matches = (value: string, slug: string, name: string) =>
    !value || slug === value || name.toLowerCase() === value.toLowerCase();
  return fixtures.find(
    ({ type, facts }) =>
      type !== "" &&
      analysisTypes.some((value) => value === type) &&
      (!scope ||
        ((!scope.type || scope.type === type) &&
          (matches(scope.team, facts.homeSlug, facts.home) ||
            matches(scope.team, facts.awaySlug, facts.away)) &&
          matches(
            scope.competition,
            facts.competitionSlug,
            facts.competition,
          ) &&
          matches(scope.season, facts.seasonKey, facts.seasonName) &&
          (!scope.date || facts.kickoff.startsWith(scope.date + "T")))),
  );
}
