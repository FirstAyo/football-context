import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reader, Stories, Feature, Learning } from "./stories";
import { publishedContent } from "@/server/editorial/published";
export const dynamic = "force-dynamic";
import { loadSettings } from "@/server/publication-settings";
import { hubDirectory } from "@/server/football/published";

export default async function Home() {
  const { config } = await loadSettings();
  const blocks = await Promise.all(
    config.sections
      .filter((s) => s.enabled)
      .map(async (section) => {
        const preferred = section.manual
          ? section.slugs
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 9)
          : [];
        const { key } = section;
        if (key === "teams" || key === "competitions") {
          const hubs = await hubDirectory(
            key === "teams" ? "team" : "competition",
            { preferred },
          );
          return {
            section,
            hubs: hubs.items.slice(0, section.limit),
            items: [],
          };
        }
        const items = await publishedContent({
          preferred,
          archive:
            key === "featured" || key === "latest"
              ? undefined
              : { kind: "category", slug: key },
        });
        return { section, hubs: [], items };
      }),
  );
  const seen = new Set<string>();
  const sections = blocks.map(({ section, hubs, items }) => {
    const selected = items
      .filter((item) => !seen.has(item.id))
      .slice(
        0,
        section.key === "featured" ? Math.min(3, section.limit) : section.limit,
      );
    selected.forEach((item) => seen.add(item.id));
    if (!selected.length && !hubs.length) return null;

    const key = section.key;
    const path =
      key === "transfer-news"
        ? "transfers"
        : key === "injury-updates"
          ? "injuries"
          : key === "squad-analysis"
            ? "category/squad-analysis"
            : key;
    const label = section.label === "Latest" ? "Latest stories" : section.label;
    const mode =
      section.layout === "list"
        ? "compact"
        : key === "match-analysis"
          ? "analysis"
          : key === "football-explained" || section.layout === "split"
            ? "split"
            : key === "transfer-news" || key === "injury-updates"
              ? "compact"
              : key === "latest"
                ? "latest"
                : "grid";
    if (key === "featured")
      return (
        <section key={key} aria-label={label}>
          {section.label !== "Top stories" && <h2>{label}</h2>}
          {section.description && <p>{section.description}</p>}
          <Feature items={selected} />
        </section>
      );
    return (
      <section
        key={key}
        className={hubs.length ? "directory-block" : "home-block"}
      >
        <div className="section-title">
          <h2>{label}</h2>
          <Link aria-label={"View all " + label} href={"/" + path}>
            View all <ArrowRight size={17} />
          </Link>
        </div>
        {section.description && <p>{section.description}</p>}
        {hubs.length ? (
          <div className="club-list">
            {hubs.map((hub) => (
              <Link key={hub.id} href={"/" + key + "/" + hub.slug}>
                <span aria-hidden="true">
                  {hub.name
                    .split(" ")
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </span>
                {hub.name}
                <ArrowRight size={17} />
              </Link>
            ))}
          </div>
        ) : (
          <Stories items={selected} mode={mode} />
        )}
      </section>
    );
  });
  const band = blocks.findIndex((b) => b.section.key === "football-explained");
  if (band >= 0 && sections[band])
    sections.splice(band, 0, <Learning key="learning" />);
  return (
    <Reader>
      {sections.some(Boolean) ? (
        <>
          <h1 className="sr-only">{config.tagline || config.name}</h1>
          <div className="edition">{sections}</div>
        </>
      ) : (
        <section className="empty-reader">
          <h1>There’s more to the game.</h1>
          <p>No articles have been published yet.</p>
          <a href="#our-purpose">Explore our purpose</a>
          <div id="our-purpose">
            <h2>Follow, understand and learn football.</h2>
            <p>
              Independent reporting, tactical analysis and guides to the game.
            </p>
          </div>
        </section>
      )}
    </Reader>
  );
}
