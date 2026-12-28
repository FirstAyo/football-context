const guideCategories = new Set([
  "football-explained",
  "competition-guides",
  "football-tactics",
  "football-history-records",
]);

export function readingVariant(
  category: string | undefined,
  fixtures: readonly { type: string }[] = [],
) {
  if (category === "match-analysis") return "analysis";
  if (category && guideCategories.has(category)) return "guide";
  return fixtures.some((link) => isAnalysisType(link.type))
    ? "analysis"
    : "editorial";
}

export function isAnalysisType(type: string) {
  return type === "pre-match-analysis" || type === "post-match-analysis";
}

export function categoryHref(slug: string) {
  switch (slug) {
    case "match-analysis":
      return "/match-analysis";
    case "transfer-news":
      return "/transfers";
    case "injury-updates":
      return "/injuries";
    case "football-explained":
      return "/football-explained";
    default:
      return "/category/" + slug;
  }
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}

export function hasPublicUpdate(published: string, modified: string) {
  return Date.parse(modified) > Date.parse(published);
}

export function readingOutline(
  headings: { id: string; text: string; level: number }[],
) {
  const entries = headings.filter(
    ({ text, level }) => text.trim() && level <= 3,
  );
  return entries.length >= 3 ? entries : [];
}
