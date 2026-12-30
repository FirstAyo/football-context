import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import {
  analysisChoices,
  matchFilters,
  publishedContent,
} from "@/server/editorial/published";
import { analysisPrimaryIn } from "@/server/football/discovery";
import { readingFixture } from "@/server/editorial/reading";
import {
  analysisLabel,
  analysisPath,
  analysisTypes,
  discoveryUrl,
  queryPage,
  queryText,
  type AnalysisType,
  type PublicQuery,
} from "@/lib/football/discovery";
import { initials } from "@/lib/editorial/reading";
import { Reader, Stories, Photo, Pitch, displayDate } from "../stories";
import {
  BrowseNav,
  DiscoveryHeading,
  EmptyDiscovery,
  Pager,
  discoveryMetadata,
} from "../discovery-ui";
import { Filters } from "./filters";
import { searchDeployment } from "@/lib/search-policy";

const pageSize = 6;
const intro = "Pre-match previews and post-match breakdowns.";
function heading(type: AnalysisType) {
  return type ? analysisLabel(type) + " analysis" : "Match Analysis";
}
function stateFor(raw: PublicQuery) {
  return {
    team: queryText(raw.team, 160),
    competition: queryText(raw.competition, 160),
    season: queryText(raw.season, 160),
    date: queryText(raw.date, 10),
  };
}
export async function analysisMetadata(raw: PublicQuery, type: AnalysisType) {
  const page = queryPage(raw.page);
  const filters = stateFor(raw);
  return discoveryMetadata(
    heading(type) + (page > 1 ? " · Page " + page : ""),
    intro,
    discoveryUrl(analysisPath(type), { ...filters, page }),
    searchDeployment().enabled && (await publishedContent({
      analysis: matchFilters.parse({ type }), page, size: pageSize,
    })).length > 0,
  );
}
function options(list: { key: string; label: string }[]) {
  return [...new Map(list.map((item) => [item.key, item])).values()].sort(
    (a, b) =>
      a.label.localeCompare(b.label, "en") || a.key.localeCompare(b.key),
  );
}
function choice(raw: string, choices: { key: string; label: string }[]) {
  return (
    choices.find((item) => item.key === raw) ??
    choices.find((item) => item.label.toLowerCase() === raw.toLowerCase())
  );
}
export async function AnalysisArchive({
  raw,
  type,
}: {
  raw: PublicQuery;
  type: AnalysisType;
}) {
  const page = queryPage(raw.page);
  const legacy = stateFor(raw);
  const legacyType = analysisTypes.find((value) => value && value === raw.type);
  if (!type && legacyType)
    permanentRedirect(
      discoveryUrl(analysisPath(legacyType), { ...legacy, page }),
    );
  const path = analysisPath(type);
  const universe = await analysisChoices();
  const teams = options(
    universe.flatMap((row) => [
      { key: row.home_slug, label: row.home },
      { key: row.away_slug, label: row.away },
    ]),
  );
  const competitions = options(
    universe.map((row) => ({
      key: row.competition_slug,
      label: row.competition,
    })),
  );
  const competition = choice(legacy.competition, competitions);
  const seasons = options(
    universe
      .filter((row) => !competition || row.competition_slug === competition.key)
      .map((row) => ({ key: row.season_key, label: row.season })),
  );
  const resolvedSeason = choice(legacy.season, seasons);
  const unavailableSeason = Boolean(legacy.season && !resolvedSeason);
  const date = matchFilters.shape.date.safeParse(legacy.date);
  // Keep unavailable names constrained to empty results. Clear an incompatible season for a valid competition.
  const filterValues = {
    team: choice(legacy.team, teams)?.key ?? legacy.team,
    competition: competition?.key ?? legacy.competition,
    season: resolvedSeason?.key ?? (competition ? "" : legacy.season),
    date: date.success ? date.data : "",
  };
  const filters = { ...filterValues, type };
  const active = Object.values(filterValues).filter(Boolean).length;
  const href = (value: number, target = type) =>
    discoveryUrl(analysisPath(target), { ...filterValues, page: value });
  const items = await publishedContent({
    analysis: filters,
    page,
    size: pageSize,
  });
  if (page > 1 && !items.length) notFound();
  const more =
    items.length === pageSize &&
    page < 1000 &&
    (
      await publishedContent({
        analysis: filters,
        page: page + 1,
        size: pageSize,
      })
    ).length > 0;
  const hero = items.find((item) =>
    item.media.some(
      (asset) =>
        asset.id === item.featuredImageId &&
        asset.width > asset.height &&
        /pitch|field at night|aerial|stadium/i.test(asset.alt),
    ),
  );
  const featurePage = !type && !active && page === 1;
  const curated = featurePage ? await analysisPrimaryIn(items) : null;
  const lead = featurePage
    ? (curated?.item ??
      items.find((item) =>
        item.football?.fixtures.some((link) =>
          analysisTypes.slice(1).some((value) => value === link.type),
        ),
      ))
    : undefined;
  const fixture = lead ? await readingFixture(lead, curated?.fixtureId) : null;
  const featured = fixture ? lead : undefined;
  const rest = items.filter((item) => item.slug !== featured?.slug);
  return (
    <Reader>
      <div className="discover-analysis">
        <section className="match-hero">
          {hero && <Photo item={hero} thumbnail />}
          <Pitch />
          <div>
            <span>
              <Link href="/">Home</Link> /{" "}
              {type ? (
                <Link href="/match-analysis">Match Analysis</Link>
              ) : (
                "Analysis"
              )}
            </span>
            <h1>{heading(type)}</h1>
            <p>{intro}</p>
          </div>
        </section>
        <div className="filter-bar">
          <BrowseNav
            label="Analysis type"
            links={analysisTypes.map((value) => ({
              href: href(1, value),
              label: analysisLabel(value),
              current: type === value,
            }))}
          />
          <Filters>
            <summary>
              <SlidersHorizontal size={18} /> Filters
              {active ? " (" + active + ")" : ""}
            </summary>
            <form key={href(page)} action={path} aria-label="Filter analysis">
              {(
                [
                  ["team", "Team", "All teams", teams],
                  [
                    "competition",
                    "Competition",
                    "All competitions",
                    competitions,
                  ],
                  ["season", "Season", "All seasons", seasons],
                ] as const
              ).map(([key, label, empty, values]) => (
                <label key={key}>
                  <span className="sr-only">{label}</span>
                  <select name={key} defaultValue={filters[key]}>
                    <option value="">{empty}</option>
                    {values.map((entry) => (
                      <option key={entry.key} value={entry.key}>
                        {entry.label}
                      </option>
                    ))}
                    {filters[key] &&
                      !values.some((entry) => entry.key === filters[key]) && (
                        <option value={filters[key]}>
                          Unavailable {label.toLowerCase()}
                        </option>
                      )}
                  </select>
                </label>
              ))}
              <label className="kick">
                Kickoff (UTC)
                <input name="date" type="date" defaultValue={filters.date} />
              </label>
              <button>Apply</button>
              <Link href={path}>Reset</Link>
            </form>
          </Filters>
        </div>
        {(unavailableSeason || !date.success) && (
          <p className="discover-note">
            Check the selected season or kickoff date. An unavailable selection
            may have been cleared.
          </p>
        )}
        {featured && fixture && (
          <section className="discover-module analysis-feature">
            <DiscoveryHeading
              title={curated ? "Featured analysis" : "Latest analysis"}
            />
            <div className="analysis-feature-grid">
              <div>
                <Photo item={featured} priority sizes="(max-width: 760px) calc(100vw - 32px), (max-width: 1350px) 65vw, 850px" />
                <h3>
                  <Link href={featured.url}>{featured.title}</Link>
                </h3>
              </div>
              <aside aria-label="Fixture context" className="analysis-context">
                <div className="analysis-context-marks" aria-hidden="true">
                  <span className="entity-mark">
                    {initials(fixture.home.name)}
                  </span>
                  <span>v</span>
                  <span className="entity-mark">
                    {initials(fixture.away.name)}
                  </span>
                </div>
                <p className="analysis-versus">
                  {fixture.home.name} v {fixture.away.name}
                </p>
                <Link href={"/competitions/" + fixture.competition.slug}>
                  {fixture.competition.name}
                </Link>
                <time dateTime={fixture.kickoff.toISOString()}>
                  {["postponed", "cancelled"].includes(fixture.status)
                    ? "Listed kickoff "
                    : null}
                  {displayDate(fixture.kickoff.toISOString())} ·{" "}
                  {fixture.kickoff.toISOString().slice(11, 16)} UTC
                </time>
                {fixture.status === "postponed" && <p>Postponed</p>}
                {fixture.status === "cancelled" && <p>Cancelled</p>}
                {fixture.status === "completed" && <p>Completed</p>}
                <strong>
                  {fixture.type === "pre-match-analysis"
                    ? "Pre-match"
                    : "Post-match"}
                </strong>
              </aside>
            </div>
          </section>
        )}
        {rest.length ? (
          <section className="discover-module">
            <DiscoveryHeading
              title={
                featured
                  ? "More recent analysis"
                  : active
                    ? "Analysis results"
                    : heading(type) === "Match Analysis"
                      ? "Latest analysis"
                      : heading(type)
              }
            />
            <Stories items={rest} mode="analysis" analysis={filters} />
          </section>
        ) : (
          !featured && (
            <EmptyDiscovery
              message="No published analysis matches this selection."
              href={path}
              action="Clear filters"
            />
          )
        )}
        <Pager
          page={page}
          more={more}
          href={(value) => href(value)}
          label="Analysis pages"
        />
      </div>
    </Reader>
  );
}
