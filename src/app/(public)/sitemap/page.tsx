import { collectionPath } from "@/lib/editorial/knowledge";
import {
  learningCollections,
  populatedEducationCategories,
} from "@/server/editorial/knowledge";
import { loadSettings } from "@/server/publication-settings";
import { pageMetadata } from "@/server/search-metadata";
import { Reader } from "../stories";

const title = "Site map";
const description = "Find football coverage, directories, guides and publication information.";
const coverage = [
  { href: "/latest", label: "Latest articles" },
  { href: "/transfers", label: "Transfers" },
  { href: "/injuries", label: "Injury updates" },
  { href: "/match-analysis", label: "Match Analysis" },
  { href: "/match-analysis/pre-match", label: "Pre-match analysis" },
  { href: "/match-analysis/post-match", label: "Post-match analysis" },
];
const directories = [
  { href: "/leagues", label: "Leagues" },
  { href: "/competitions", label: "Competitions" },
  { href: "/teams", label: "Teams" },
];

export function generateMetadata() {
  return pageMetadata(title, description, "/sitemap", false);
}

export default async function SitemapPage() {
  const [site, education, topics, series] = await Promise.all([
    loadSettings(),
    populatedEducationCategories(),
    learningCollections("topic", { size: 8 }),
    learningCollections("series", { size: 8 }),
  ]);
  const groups = [
    { name: "Coverage", links: coverage },
    { name: "Football directories", links: directories },
    {
      name: "Knowledge Centre",
      links: [
        { href: "/knowledge", label: "Knowledge Centre" },
        ...education.map(({ href, name }) => ({ href, label: name })),
        { href: "/topics", label: "All topics" },
        { href: "/series", label: "All series" },
      ],
    },
    {
      name: "Topics",
      links: topics.items.map(({ slug, name }) => ({
        href: collectionPath("topic", slug),
        label: name,
      })),
    },
    {
      name: "Series",
      links: series.items.map(({ slug, name }) => ({
        href: collectionPath("series", slug),
        label: name,
      })),
    },
    {
      name: "Publication",
      links: site.config.pages
        .filter(({ enabled, body }) => enabled && body.trim())
        .map(({ key, label }) => ({ href: "/" + key, label })),
    },
  ];
  return (
    <Reader website={site}>
      <div className="story">
        <h1>{title}</h1>
        <p>{description}</p>
        {groups.filter(({ links }) => links.length).map(({ name, links }) => (
          <section key={name}>
            <h2>{name}</h2>
            <ul>
              {links.map(({ href, label }) => (
                <li key={href}><a href={href}>{label}</a></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Reader>
  );
}
