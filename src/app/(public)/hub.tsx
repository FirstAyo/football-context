import { notFound, permanentRedirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  competitionMembers,
  discoveryHub,
  hubHighlights,
  leadCoverage,
  publicSeasons,
  teamMemberships,
} from "@/server/football/discovery";
import { hubArticles } from "@/server/football/published";
import {
  directorySize,
  discoveryUrl,
  queryPage,
  queryText,
  type PublicQuery,
} from "@/lib/football/discovery";
import type { HubKind } from "@/lib/football/contracts";
import { Reader, Feature, Stories, Pitch, ResponsiveSources, type Story } from "./stories";
import {
  BrowseNav,
  Crumbs,
  DiscoveryHeading,
  EmptyDiscovery,
  EntityCard,
  EntityMark,
  Pager,
  discoveryMetadata,
  entityHref,
} from "./discovery-ui";

type PublicHub = NonNullable<Awaited<ReturnType<typeof discoveryHub>>>;
type TeamMembership = Awaited<ReturnType<typeof teamMemberships>>[number];
type Member = Awaited<ReturnType<typeof competitionMembers>>[number];

function getHubQuery(raw: PublicQuery) {
  return {
    section: queryText(raw.section, 60),
    season: queryText(raw.season, 160),
    page: queryPage(raw.page),
  };
}
export async function hubMetadata(
  kind: HubKind,
  slug: string,
  raw: PublicQuery,
) {
  const hub = await discoveryHub(kind, slug);
  if (!hub) return {};
  const { section: requested, season, page } = getHubQuery(raw);
  const section = requested || (page > 1 ? "all" : "");
  const view = hub.sections.find((item) => item.key === section);
  const name =
    view?.label ||
    (section === "members"
      ? "Teams"
      : section === "memberships"
        ? "Competition memberships"
        : section === "all"
          ? "All coverage"
          : "");
  const title = [hub.seoTitle || hub.name, name, page > 1 ? "Page " + page : ""]
    .filter(Boolean)
    .join(" · ");
  return discoveryMetadata(
    title,
    view?.description || hub.seoDescription || hub.description || hub.overview,
    discoveryUrl(entityHref(hub), { section, season, page }),
    Boolean(hub.description.trim() || hub.overview.trim()),
  );
}

function HubHero({
  hub,
  compact,
  membership,
}: {
  hub: PublicHub;
  compact: boolean;
  membership?: TeamMembership;
}) {
  const intro = hub.overview || hub.description;
  const crestCredit =
    hub.markId && hub.markCredit && !/unsplash/i.test(hub.markLicense ?? "")
      ? hub.markCredit
      : null;
  return (
    <>
      <Crumbs
        title={hub.name}
        parent={
          hub.kind === "team"
            ? { href: "/teams", label: "Teams" }
            : { href: "/competitions", label: "Competitions" }
        }
      />
      <header className="entity-hero" data-compact={compact}>
        {!compact &&
          (hub.coverId ? (
            <picture>
              <ResponsiveSources id={hub.coverId} variants={hub.coverVariants ?? undefined}
                sizes="(max-width: 1350px) calc(100vw - 48px), 1280px" />
            <Image
              alt={hub.coverAlt ?? ""}
              src={"/media/" + hub.coverId + "/display.webp"}
              unoptimized
              fill
              fetchPriority="high"
              loading="eager"
            />
            </picture>
          ) : (
            <Pitch />
          ))}
        <div className="entity-hero-content">
          <EntityMark entity={hub} />
          <div>
            <h1>{hub.name}</h1>
            <p className="entity-identity">
              {[hub.classification, hub.region].filter(Boolean).join(" · ")}
            </p>
            {!compact && intro && <p className="entity-description">{intro}</p>}
            {!compact && membership?.current && (
              <Link
                className="entity-current"
                href={discoveryUrl(entityHref(membership), {
                  section: "members",
                  season: membership.key,
                })}
              >
                {membership.name} · {membership.season} <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </div>
      </header>
      {!compact && hub.coverId && (hub.coverCaption || hub.coverCredit) && (
        <p className="entity-credit">
          {[hub.coverCaption, hub.coverCredit].filter(Boolean).join(" · ")}
        </p>
      )}
      {crestCredit && <p className="entity-credit">{crestCredit}</p>}
    </>
  );
}

function MembershipList({
  hub,
  members,
  affiliations,
  season,
  seasons,
  full,
}: {
  hub: PublicHub;
  members: Member[];
  affiliations: TeamMembership[];
  season: string;
  seasons: Awaited<ReturnType<typeof publicSeasons>>;
  full: boolean;
}) {
  const path = entityHref(hub);
  return (
    <>
      {hub.kind === "competition" && seasons.length > 0 && (
        <form action={path} className="discover-form membership-filter">
          {full && <input type="hidden" name="section" value="members" />}
          <label>
            Team membership season
            <select name="season" defaultValue={season}>
              {seasons.map((edition) => (
                <option key={edition.key} value={edition.key}>
                  {edition.name}
                  {edition.current ? " (current)" : ""}
                </option>
              ))}
            </select>
          </label>
          <button>Show teams</button>
        </form>
      )}
      {members.length || affiliations.length ? (
        <div className="entity-grid">
          {members.map((team) => (
            <EntityCard key={team.slug} entity={team} />
          ))}
          {affiliations.map((entry) => (
            <EntityCard
              key={entry.slug + ":" + entry.key}
              entity={entry}
              context={entry.season + (entry.current ? " · Current" : "")}
            />
          ))}
        </div>
      ) : (
        <p className="discover-note">
          No publicly listed teams in this season.
        </p>
      )}
    </>
  );
}

export async function Hub({
  kind,
  slug,
  query,
}: {
  kind: HubKind;
  slug: string;
  query: Promise<PublicQuery>;
}) {
  const hub = await discoveryHub(kind, slug);
  if (!hub) notFound();
  const state = getHubQuery(await query);
  const path = entityHref(hub);
  if (slug !== hub.slug) permanentRedirect(discoveryUrl(path, state));
  const section = state.section || (state.page > 1 ? "all" : "");
  const memberKey = kind === "competition" ? "members" : "memberships";
  const [highlights, seasons] = await Promise.all([
    hubHighlights(hub.id),
    kind === "competition" ? publicSeasons(hub.slug) : [],
  ]);
  const sections = hub.sections.filter(
    (item) =>
      (highlights.has(item.key) ||
        (item.key !== "overview" && item.description.trim()) ||
        (item.key === "about" && hub.description.trim())),
  );
  const selected = sections.find((item) => item.key === section);
  const activeSeason =
    seasons.find((item) => item.key === state.season) ?? seasons[0];
  const viewSize = section === memberKey ? directorySize : 6;
  const [members, affiliations, archive, featured] = await Promise.all([
    activeSeason && (!section || section === memberKey)
      ? competitionMembers(hub.slug, activeSeason.key, state.page, viewSize)
      : [],
    kind === "team"
      ? teamMemberships(
          hub.id,
          section === memberKey ? state.page : 1,
          viewSize,
        )
      : [],
    section === "all" || selected
      ? hubArticles(hub.id, {
          section: selected?.key,
          page: state.page,
          mode: "combined",
        })
      : null,
    !section ? leadCoverage(hub.id) : null,
  ]);
  const affiliationsExist =
    kind === "team" &&
    (affiliations.length > 0 || (section === memberKey && state.page > 1));
  const showMembership = Boolean(activeSeason) || affiliationsExist;
  if (
    section &&
    !selected &&
    section !== "all" &&
    !(section === memberKey && showMembership)
  )
    notFound();
  if (
    state.page > 1 &&
    !(
      archive?.items.length ||
      members.length ||
      (section === memberKey && affiliations.length)
    )
  )
    notFound();
  const href = (key: string, page = 1) =>
    discoveryUrl(path, {
      section: key,
      season: activeSeason && state.season ? activeSeason.key : undefined,
      page,
    });
  const membershipTitle =
    kind === "team" ? "Competition memberships" : "Explore teams";
  const nav = [
    { label: "Overview", key: "" },
    ...(highlights.size ? [{ label: "All coverage", key: "all" }] : []),
    ...sections.map((item) => ({
      label: item.key === "overview" && item.label === "Overview" ? "Overview articles" : item.label,
      key: item.key,
    })),
    ...(showMembership
      ? [{ label: kind === "team" ? "Competitions" : "Teams", key: memberKey }]
      : []),
  ];
  const membershipBlock = (
    <MembershipList
      hub={hub}
      members={members}
      affiliations={affiliations}
      season={activeSeason?.key ?? ""}
      seasons={seasons}
      full={section === memberKey}
    />
  );
  const lead = featured?.items.slice(0, 3) ?? [];
  const seen = new Set(lead.map((item) => item.slug));
  const modules = sections.flatMap((item) => {
    if (section || item.key === "overview") return [];
    const educational = ["about", "guides", "history"].includes(item.key);
    const primary = item.key === "about" ? featured?.primary : null;
    const candidates = highlights.get(item.key) ?? [];
    const cards = [
      ...new Map(
        [...(primary ? [primary] : []), ...candidates].map((story) => [
          story.slug,
          story,
        ]),
      ).values(),
    ]
      .filter((story) => !seen.has(story.slug))
      .slice(0, 3);
    cards.forEach((story) => seen.add(story.slug));
    return [{ ...item, educational, cards }];
  });
  function guideRows(cards: Story[]) {
    return (
      <ul>
        {cards.map((story) => (
          <li key={story.slug}>
            <Link href={story.url}>
              {story.title} <ArrowRight size={15} />
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <Reader>
      <div className="discover-hub">
        <HubHero
          hub={hub}
          compact={Boolean(section)}
          membership={affiliations[0]}
        />
        <BrowseNav
          label={hub.name + " sections"}
          links={nav.map((item) => ({
            href: href(item.key),
            label: item.label,
            current: section === item.key,
          }))}
        />
        {state.season && activeSeason?.key !== state.season && (
          <p className="discover-note">
            The requested season is unavailable. Showing the available default.
          </p>
        )}
        {section === memberKey && (
          <section className="discover-module">
            <DiscoveryHeading title={membershipTitle} />
            {membershipBlock}
            <Pager
              page={state.page}
              more={
                state.page * directorySize <
                (members[0]?.total ?? affiliations[0]?.total ?? 0)
              }
              href={(page) => href(memberKey, page)}
            />
          </section>
        )}
        {archive && (
          <section className="discover-module">
            <DiscoveryHeading title={selected?.label ?? "All coverage"} />
            {selected?.description && (
              <p className="discover-note">{selected.description}</p>
            )}
            {selected?.key === "about" && hub.description && (
              <p className="discover-note">{hub.description}</p>
            )}
            {archive.items.length ? (
              <Stories
                items={archive.items}
                mode={section === "match-analysis" ? "analysis" : "reading"}
              />
            ) : (
              <EmptyDiscovery
                message="No articles have been published in this section."
                href={href("")}
                action="Back to overview"
              />
            )}
            <Pager
              page={state.page}
              more={state.page * 20 < archive.total}
              href={(page) => href(section, page)}
            />
          </section>
        )}
        {!section && (
          <>
            {lead.length > 0 && (
              <section className="discover-module">
                <DiscoveryHeading
                  title={
                    featured?.curated ? "Featured coverage" : "Latest coverage"
                  }
                  href={href("all")}
                />
                <Feature items={lead} />
              </section>
            )}
            {modules.map((item) => (
              <section
                key={item.key}
                className={
                  "discover-module" +
                  (item.educational ? " editorial-band" : "")
                }
              >
                <DiscoveryHeading title={item.label} href={href(item.key)} />
                {item.description && (
                  <p className="discover-note">{item.description}</p>
                )}
                {item.key === "about" &&
                  hub.description &&
                  hub.description !== hub.overview && (
                    <p className="discover-note">{hub.description}</p>
                  )}
                {item.cards.length > 0 &&
                  (item.educational ? (
                    guideRows(item.cards)
                  ) : (
                    <Stories
                      items={item.cards}
                      mode={
                        item.key === "match-analysis" ? "analysis" : "reading"
                      }
                    />
                  ))}
                {!item.cards.length && !highlights.has(item.key) && (
                  <p className="discover-note">
                    No articles have been published in this section.
                  </p>
                )}
                {!item.cards.length && highlights.has(item.key) && (
                  <Link className="discover-section-link" href={href(item.key)}>
                    Explore {item.label} <ArrowRight size={16} />
                  </Link>
                )}
              </section>
            ))}
            {!lead.length && !modules.length && (
              <EmptyDiscovery
                message="This hub has no published coverage yet."
                href={kind === "team" ? "/teams" : "/competitions"}
                action="Back to the directory"
              />
            )}
            {showMembership && (
              <section className="discover-module">
                <DiscoveryHeading
                  title={membershipTitle}
                  href={href(memberKey)}
                />
                {membershipBlock}
              </section>
            )}
          </>
        )}
      </div>
    </Reader>
  );
}
