import { analysisFixture, type AnalysisScope } from "@/lib/football/discovery";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { cache } from "react";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import {
  publicCategories,
  type publishedContent,
} from "@/server/editorial/published";
import {
  loadSettings,
  type ReaderSettings,
} from "@/server/publication-settings";
import {
  fixedDestination,
  resolvedLinks,
  websiteReferences,
} from "@/server/website-targets";
import type { SiteLink } from "@/lib/website";
import { responsiveSources, type Rendition } from "@/lib/image-variants";

export function ResponsiveSources({ id, variants, sizes }: {
  id: string;
  variants?: Rendition[];
  sizes: string;
}) {
  const { avif, webp } = responsiveSources(id, variants);
  return <>
    {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
    {webp && <source type="image/webp" srcSet={webp} sizes={sizes} />}
  </>;
}
import { educationCategories } from "@/server/editorial/knowledge";
import { Masthead, type Destination, type Group } from "./theme";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-900.css";
import "./reader.css";

export type Story = Awaited<ReturnType<typeof publishedContent>>[number];
const categories = cache(publicCategories);
const dest = (key: string, label: string) => ({ href: "/" + key, label });
export async function learningLinks() {
  return [
    ...(await educationCategories()).map(({ href, name }) => ({
      href,
      label: name,
    })),
    dest("topics", "Topics"),
    dest("series", "Series"),
  ];
}
function Brand({
  name,
  demo,
  logo,
}: {
  name: string;
  demo: boolean;
  logo?: string;
}) {
  const plain = demo ? name.replace(/\s*·\s*Demo$/i, "") : name;
  return (
    <Link className="brand" href="/">
      {logo ? (
        <Image
          className="website-logo"
          src={logo}
          width={210}
          height={62}
          unoptimized
          alt={plain}
        />
      ) : plain.toLowerCase() === "football context" ? (
        <span>
          football<b>context.</b>
        </span>
      ) : (
        <span>{plain}</span>
      )}
      {demo && <small>Demo</small>}
      <span className="sr-only"> home</span>
    </Link>
  );
}
function group(label: string, links: Destination[]) {
  return links.length ? (
    <nav aria-label={label}>
      <strong>{label}</strong>
      {links.map((l) => (
        <Link prefetch={false} key={l.href} href={l.href}>
          {l.label}
        </Link>
      ))}
    </nav>
  ) : null;
}
export async function Reader({
  children,
  website,
  themeOverride,
}: {
  children: React.ReactNode;
  website?: ReaderSettings;
  themeOverride?: "light" | "dark";
}) {
  const { config, presentation } = website ?? (await loadSettings());
  const demo =
    process.env.DEPLOYMENT_ENV === "local" &&
    process.env.POSTGRES_DB === "reader_demo";
  const pref = (await cookies()).get("reader_theme")?.value;
  const theme =
    themeOverride ?? (pref === "light" || pref === "dark" ? pref : "system");
  const enabled = config.links.filter((l) => l.enabled);
  const search = enabled.find((l) => l.key === "search" && !l.footer);
  const [learn, available] = await Promise.all([learningLinks(), categories()]);
  const inherited: Group[] = enabled
    .filter((l) => !l.footer && l !== search)
    .map(({ key, label }) => {
      const base = dest(key, label);
      if (key === "knowledge") return { ...base, children: [base, ...learn] };
      if (key === "match-analysis")
        return {
          ...base,
          label: label === "Match Analysis" ? "Analysis" : label,
          children: [
            base,
            dest("match-analysis/pre-match", "Pre-match analysis"),
            dest("match-analysis/post-match", "Post-match analysis"),
            ...(available.has("squad-analysis")
              ? [dest("category/squad-analysis", "Squad Analysis")]
              : []),
            ...(available.has("injury-updates")
              ? [dest("injuries", "Injury Updates")]
              : []),
          ],
        };
      return base;
    });
  const entries = [
    ...(presentation.menu ?? []).flatMap((parent) => [
      parent,
      ...parent.children,
    ]),
    ...(presentation.footer ?? []).flatMap((block) => block.links),
  ];
  const [resolved, images] = await Promise.all([
    resolvedLinks(
      entries.flatMap((item) =>
        item.enabled && item.target ? [item.target] : [],
      ),
    ),
    websiteReferences("asset", {
      ids: presentation.logo ? [presentation.logo] : [],
    }),
  ]);
  function resolve(item: SiteLink) {
    if (!item.enabled || !item.target) return null;
    const href =
      item.target.kind === "route"
        ? fixedDestination(item.target.value, config.pages)
        : resolved.get(item.target.kind + ":" + item.target.value);
    return href ? { href, label: item.label } : null;
  }
  const groups =
    presentation.menu === null
      ? inherited
      : presentation.menu.flatMap((item) => {
          if (!item.enabled) return [];
          const own = resolve(item);
          const children = item.children.flatMap(
            (child) => resolve(child) ?? [],
          );
          if (!children.length) return own ? [own] : [];
          return [
            {
              label: item.label,
              href: own?.href ?? "#menu-" + item.id,
              children:
                own && !children.some((child) => child.href === own.href)
                  ? [own, ...children]
                  : children,
            },
          ];
        });
  const pages = config.pages.filter((p) => p.enabled);
  const legal = pages.filter((p) =>
    ["privacy-policy", "terms-of-use"].includes(p.key),
  );
  const brand = <Brand name={config.name} demo={demo} logo={images[0]?.href} />;
  return (
    <div className="reader" data-theme={theme} data-accent={config.accent}>
      <Masthead
        brand={brand}
        groups={groups}
        initial={theme}
        search={search?.label ?? (presentation.menu ? "Search" : "")}
      />
      <main id="main" className="shell" tabIndex={-1}>
        {children}
      </main>
      <footer className="bottom">
        <div className="shell">
          <div className="columns">
            <div>
              {brand}
              <p>{config.tagline}</p>
              {config.footer && <p>{config.footer}</p>}
              {presentation.social.length > 0 && (
                <nav aria-label="Social profiles" className="website-social">
                  {presentation.social.map((link) => (
                    <a href={link.url} key={link.platform} rel="noreferrer">
                      {link.platform === "youtube"
                        ? "YouTube"
                        : link.platform === "instagram"
                          ? "Instagram"
                          : "Bluesky"}
                    </a>
                  ))}
                </nav>
              )}
            </div>
            {presentation.footer ? (
              presentation.footer
                .filter((block) => block.enabled)
                .map((block) => (
                  <div key={block.id}>
                    {group(
                      block.label,
                      block.links.flatMap((item) => resolve(item) ?? []),
                    )}
                  </div>
                ))
            ) : (
              <>
                {group(
                  "Explore",
                  enabled
                    .filter(
                      (l) =>
                        l.footer ||
                        ["latest", "competitions", "teams", "leagues"].includes(
                          l.key,
                        ),
                    )
                    .map((l) => dest(l.key, l.label)),
                )}
                {group("Learn", [
                  ...enabled
                    .filter((link) => link.key === "knowledge" && !link.footer)
                    .map((link) => dest(link.key, link.label)),
                  ...learn,
                ])}
                {group("Publication", [
                  ...pages
                    .filter((p) => !legal.includes(p))
                    .map((p) => dest(p.key, p.label)),
                  dest("rss.xml", "RSS feed"),
                ])}
              </>
            )}
          </div>
          <div className="credits">
            <span>
              © {new Date().getUTCFullYear()} {config.name}
            </span>
            {legal.map((p) => (
              <Link key={p.key} href={"/" + p.key}>
                {p.label}
              </Link>
            ))}
            <a href="/rss.xml">RSS</a>
            <a href="#top">
              Back to top <ArrowUp size={16} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Pitch() {
  return (
    <svg
      className="pitch-lines"
      aria-hidden="true"
      viewBox="0 0 320 144"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <path d="M1 1H319V143H1ZM160 1V143M1 31H53V113H1M319 31H267V113H319M1 53H21V91H1M319 53H299V91H319" />
      <circle cx="160" cy="72" r="29" />
      <path
        d="M84 92Q98 7 154 42M177 109Q222 138 241 59"
        strokeDasharray="5 4"
      />
      <path d="M144 43L155 43L152 32M232 64L241 57L245 68M94 58l10 10m0-10L94 68M200 18l10 10m0-10L200 28M226 93l10 10m0-10L226 103" />
      <circle cx="84" cy="99" r="6" />
      <circle cx="170" cy="106" r="6" />
      <circle cx="243" cy="39" r="6" />
    </svg>
  );
}
export async function Learning({
  title = "Knowledge Centre",
  intro,
}: {
  title?: string;
  intro?: string;
}) {
  const links = await learningLinks();
  return (
    <div className="learning">
      <div>
        {intro === undefined ? (
          <h2>
            <Link href="/knowledge">{title}</Link>
          </h2>
        ) : (
          <h1>{title}</h1>
        )}
        <p>{intro || "Explore the rules, tactics and history of the game."}</p>
        <nav aria-label="Learning paths">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label} <ArrowUpRight size={16} />
            </Link>
          ))}
        </nav>
      </div>
      <Pitch />
    </div>
  );
}
export function PageHead({
  title,
  children,
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <span>
        <Link href="/">Home</Link> / {title}
      </span>
      <h1>{title}</h1>
      {children}
    </div>
  );
}
export const displayDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
export function Photo({
  item,
  priority = false,
  eager = false,
  thumbnail = false,
  sizes = "(max-width: 700px) calc(100vw - 32px), (max-width: 1350px) 33vw, 420px",
}: {
  item: Pick<Story, "featuredImageId" | "featuredAlt"> & {
    category: Pick<Story["category"], "name">;
    media: (Pick<Story["media"][number], "id" | "alt" | "credit" | "license"> & { variants?: Rendition[] })[];
  };
  priority?: boolean;
  eager?: boolean;
  thumbnail?: boolean;
  sizes?: string;
}) {
  const image = item.media.find((a) => a.id === item.featuredImageId);
  return (
    <div className="photo">
      {image ? (
        <>
          <picture>
            <ResponsiveSources id={image.id} variants={image.variants} sizes={sizes} />
          <Image
            unoptimized
            fill
            fetchPriority={priority ? "high" : undefined}
            loading={priority || eager ? "eager" : "lazy"}
            src={
              "/media/" +
              image.id +
              (thumbnail ? "/thumb.webp" : "/display.webp")
            }
            alt={item.featuredAlt || image.alt}
          />
          </picture>
          {image.credit && !/unsplash/i.test(image.license) && (
            <small>{image.credit}</small>
          )}
        </>
      ) : (
        <>
          <Pitch />
          <span>{item.category.name}</span>
        </>
      )}
    </div>
  );
}
function Card({
  item,
  mode,
  analysis,
}: {
  item: Story;
  mode: string;
  analysis?: AnalysisScope;
}) {
  const fixture = analysisFixture(item.football?.fixtures ?? [], analysis);
  const phase =
    fixture?.type === "pre-match-analysis"
      ? "Pre-match"
      : fixture
        ? "Post-match"
        : "";
  const lead = mode === "lead",
    rail = mode === "rail";
  const Heading = mode === "reading" ? "h3" : "h2";
  const byline =
    [item.football?.competitions[0]?.name, phase].filter(Boolean).join(" · ") ||
    item.authors.map((a) => a.name).join(", ");
  return (
    <article className={"tile " + mode}>
      <Photo
        item={item}
        priority={lead}
        eager={rail}
        thumbnail={mode === "reading"}
        sizes={lead
          ? "(max-width: 880px) calc(100vw - 32px), (max-width: 1350px) 65vw, 850px"
          : ["compact", "latest", "rail", "reading", "split"].includes(mode)
            ? "(max-width: 700px) 104px, (max-width: 1350px) 30vw, 420px"
            : undefined}
      />
      <div className="tile-copy">
        <div className="kicker">
          {mode === "analysis" && phase ? phase : item.category.name}
          {!lead && !rail && (
            <time dateTime={item.publishedAt}>
              {displayDate(item.publishedAt)}
            </time>
          )}
        </div>
        <Heading>
          <a href={item.url}>{item.title}</a>
        </Heading>
        {lead && byline && <p>{byline}</p>}
        {mode === "analysis" && fixture && (
          <p className="analysis-caption">
            {fixture.facts.competition}
            {" · "}
            <time dateTime={fixture.facts.kickoff}>
              {displayDate(fixture.facts.kickoff)} UTC
            </time>
            {fixture.facts.status === "postponed"
              ? " · Postponed"
              : fixture.facts.status === "cancelled"
                ? " · Cancelled"
                : ""}
          </p>
        )}
        {mode === "grid" && item.excerpt && <p>{item.excerpt}</p>}
      </div>
    </article>
  );
}
export function Feature({ items }: { items: Story[] }) {
  const [first, ...rest] = items;
  if (!first) return null;
  return (
    <div className="feature" data-count={items.length}>
      <Card item={first} mode="lead" />
      {rest.length > 0 && (
        <div className="rails">
          {rest.map((item) => (
            <Card key={item.slug} item={item} mode="rail" />
          ))}
        </div>
      )}
    </div>
  );
}
export function Stories({
  items,
  mode = "grid",
  analysis,
}: {
  items: Story[];
  mode?: string;
  analysis?: AnalysisScope;
}) {
  return (
    <div className={"stories " + mode + "-group"}>
      {items.map((item) => (
        <Card key={item.slug} item={item} mode={mode} analysis={analysis} />
      ))}
    </div>
  );
}
