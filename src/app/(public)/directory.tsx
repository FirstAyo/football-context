import { notFound } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import {
  browseEntities,
  directoryClasses,
  membershipCompetitions,
  publicSeasons,
} from "@/server/football/discovery";
import {
  directorySize,
  discoveryUrl,
  queryPage,
  queryText,
  type PublicQuery,
} from "@/lib/football/discovery";
import { Reader } from "./stories";
import {
  loadSettings,
  type ReaderSettings,
} from "@/server/publication-settings";
import { websiteReferences } from "@/server/website-targets";
import { searchDeployment } from "@/lib/search-policy";
import {
  BrowseNav,
  Crumbs,
  DiscoveryHeading,
  EmptyDiscovery,
  EntityCard,
  Pager,
  discoveryMetadata,
} from "./discovery-ui";

export const directoryNames = {
  competitions: {
    title: "Competitions",
    description:
      "Explore leagues and cup competitions through their stories and guides.",
  },
  leagues: {
    title: "Leagues",
    description:
      "Explore league football through our coverage, analysis and guides.",
  },
  teams: {
    title: "Teams",
    description:
      "Find club stories, match analysis and guides to the teams you follow.",
  },
} as const;
type DirectoryKey = keyof typeof directoryNames;

function directoryQuery(raw: PublicQuery) {
  return {
    q: queryText(raw.q),
    format: queryText(raw.format, 60),
    competition: queryText(raw.competition, 160),
    season: queryText(raw.season, 160),
    page: queryPage(raw.page),
  };
}
export async function directoryMetadata(key: DirectoryKey, raw: PublicQuery) {
  const state = directoryQuery(raw);
  const { title, description } = directoryNames[key];
  const eligible = searchDeployment().enabled && !state.q && (
    await browseEntities(key === "teams" ? "team" : "competition", {
      page: state.page, leagues: key === "leagues",
    })
  ).items.length > 0;
  return discoveryMetadata(
    state.page > 1 ? title + " · Page " + state.page : title,
    description,
    discoveryUrl("/" + key, {
      q: state.q,
      page: state.page,
      ...(key === "teams"
        ? { competition: state.competition, season: state.season }
        : key === "competitions"
          ? { format: state.format }
          : {}),
    }),
    eligible,
  );
}

export async function Directory({
  name,
  query,
  website,
  theme,
}: {
  name: DirectoryKey;
  query: Promise<PublicQuery>;
  website?: ReaderSettings;
  theme?: "light" | "dark";
}) {
  const { title, description } = directoryNames[name];
  const path = "/" + name,
    teams = name === "teams",
    leagues = name === "leagues";
  const state = directoryQuery(await query);
  const [formats, competitions] = await Promise.all([
    teams || leagues ? [] : directoryClasses(false),
    teams ? membershipCompetitions() : [],
  ]);
  const competition =
    competitions.find((item) => item.slug === state.competition)?.slug ?? "";
  const seasons = competition ? await publicSeasons(competition, true) : [];
  const season = seasons.find((item) => item.key === state.season)?.key ?? "";
  const format = formats.find((item) => item.key === state.format)?.key ?? "";
  const { items, total } = await browseEntities(
    teams ? "team" : "competition",
    {
      term: state.q,
      format,
      competition,
      season,
      leagues,
      page: state.page,
    },
  );
  if (state.page > 1 && !items.length) notFound();
  const href = (page: number) =>
    discoveryUrl(path, { q: state.q, format, competition, season, page });
  const filtered = Boolean(state.q || format || competition || season);
  const site = website ?? (await loadSettings());
  const queued = teams
    ? site.presentation.highlights.teams
    : site.presentation.highlights.competitions;
  const choices =
    !filtered && state.page === 1
      ? await websiteReferences(teams ? "team" : "competition", { ids: queued })
      : [];
  const highlights = queued.flatMap((id) => {
    const match = choices.find((row) => row.id === id);
    return match && (!leagues || match.scope === "domestic-league")
      ? [match]
      : [];
  });
  const label = teams ? "team" : leagues ? "league" : "competition";
  return (
    <Reader website={site} themeOverride={theme}>
      <div className="discover-index">
        <Crumbs title={title} />
        <header className="discover-heading">
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        {!teams && (
          <BrowseNav
            label="Competition directories"
            links={[
              {
                href: discoveryUrl("/competitions", { q: state.q }),
                label: "All competitions",
                current: !leagues,
              },
              {
                href: discoveryUrl("/leagues", { q: state.q }),
                label: "Leagues",
                current: leagues,
              },
            ]}
          />
        )}
        <form
          className="discover-form"
          action={path}
          role="search"
          aria-label={"Find " + title.toLowerCase()}
        >
          <label className="discover-search">
            <span className="sr-only">Find a {label}</span>
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              name="q"
              defaultValue={state.q}
              maxLength={100}
              placeholder={leagues ? "Find a league" : "Find a " + label}
            />
          </label>
          {formats.length > 1 && (
            <label>
              <span className="sr-only">Competition format</span>
              <select name="format" defaultValue={format}>
                <option value="">All formats</option>
                {formats.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {competitions.length > 0 && (
            <label>
              <span className="sr-only">Competition membership</span>
              <select name="competition" defaultValue={competition}>
                <option value="">All competitions</option>
                {competitions.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {seasons.length > 0 && (
            <label>
              <span className="sr-only">Membership season</span>
              <select name="season" defaultValue={season}>
                <option value="">All seasons</option>
                {seasons.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name}
                    {item.current ? " (current)" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button>Search</button>
          {filtered && (
            <Link className="discover-reset" href={path}>
              Reset
            </Link>
          )}
        </form>
        {((state.competition && !competition) ||
          (state.season && !season) ||
          (state.format && !format)) && (
          <p className="discover-note">An unavailable filter was cleared.</p>
        )}
        {highlights.length > 0 && (
          <section className="discover-browse">
            <DiscoveryHeading
              title={
                teams ? "Featured teams" : "Featured " + title.toLowerCase()
              }
            />
            <div className="entity-grid">
              {highlights.map((item) => (
                <EntityCard
                  key={item.id}
                  entity={{
                    ...item,
                    kind: teams ? "team" : "competition",
                    slug: item.href.split("/").at(-1)!,
                    name: item.label,
                    markId: null,
                    markCredit: null,
                    markLicense: null,
                  }}
                />
              ))}
            </div>
          </section>
        )}
        {items.length ? (
          <section className="discover-browse">
            <DiscoveryHeading
              title={
                filtered ? "Search results" : "Browse " + title.toLowerCase()
              }
            />
            <p className="discover-count">
              {total} {total === 1 ? label : title.toLowerCase()}
              {competition && !season ? " across all eligible seasons" : ""}
            </p>
            <div
              className="entity-grid"
              data-kind={teams ? "team" : "competition"}
            >
              {items.map((item) => (
                <EntityCard
                  key={item.slug}
                  entity={item}
                  context={
                    item.membership
                      ? item.membership.name + " · " + item.membership.season
                      : [item.classification, item.region]
                          .filter(Boolean)
                          .join(" · ")
                  }
                />
              ))}
            </div>
            <Pager
              page={state.page}
              more={state.page * directorySize < total}
              href={href}
            />
          </section>
        ) : (
          <EmptyDiscovery
            message={
              filtered
                ? "No " + title.toLowerCase() + " match these filters."
                : "No " + title.toLowerCase() + " have been published yet."
            }
            href={filtered ? path : "/latest"}
            action={filtered ? "Reset filters" : "Explore latest stories"}
          />
        )}
        {teams && !filtered && competitions.length > 0 && (
          <section className="discover-explore">
            <DiscoveryHeading title="Explore by competition" />
            <ul>
              {competitions.slice(0, 6).map((item) => (
                <li key={item.slug}>
                  <Link href={"/competitions/" + item.slug}>{item.name}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Reader>
  );
}
