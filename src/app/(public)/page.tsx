import { Brand } from "@/components/brand";
import { getSiteConfig } from "@/lib/site-config";

const pillars = [
  {
    number: "01",
    title: "Follow football.",
    text: "The stories that matter, with the context behind the headlines.",
    label: "News & developments",
  },
  {
    number: "02",
    title: "Understand football.",
    text: "A closer look at the decisions, details and ideas that shape the game.",
    label: "Analysis & perspective",
  },
  {
    number: "03",
    title: "Learn football.",
    text: "Clear explanations of the game, from its fundamentals to its history.",
    label: "Knowledge & discovery",
  },
];

export default function Home() {
  const site = getSiteConfig(process.env);
  return (
    <div className="site-shell">
      <header className="site-header wrap">
        <Brand name={site.name} />
        <span className="preview-label">
          <span aria-hidden="true" />
          Local foundation preview
        </span>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="hero wrap" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              Independent football. A wider perspective.
            </p>
            <h1 id="hero-title">
              There’s more
              <br />
              to the <span>game.</span>
            </h1>
            <p className="hero-description">
              A home for the stories, ideas and knowledge that bring football
              into focus.
            </p>
            <a className="text-link" href="#our-purpose">
              Explore our purpose <span aria-hidden="true">↘</span>
            </a>
          </div>
          <div className="pitch-art" aria-hidden="true">
            <div className="pitch-grid" />
            <div className="pitch-outline">
              <span className="halfway" />
              <span className="centre-circle" />
              <span className="penalty top" />
              <span className="penalty bottom" />
            </div>
            <span className="art-caption">
              A different view of the beautiful game
            </span>
            <span className="art-cross cross-one">+</span>
            <span className="art-cross cross-two">+</span>
          </div>
        </section>
        <section
          id="our-purpose"
          className="purpose wrap"
          aria-labelledby="purpose-title"
        >
          <div className="section-heading">
            <p className="eyebrow">Our purpose</p>
            <h2 id="purpose-title">The game. In context.</h2>
            <p>Three ways to see football more clearly.</p>
          </div>
          <div className="pillar-grid">
            {pillars.map((pillar) => (
              <article className="pillar" key={pillar.number}>
                <span className="pillar-number" aria-hidden="true">
                  {pillar.number}
                </span>
                <h3>{pillar.title}</h3>
                <p>{pillar.text}</p>
                <span className="pillar-label">{pillar.label}</span>
              </article>
            ))}
          </div>
        </section>
        <section className="empty-section wrap" aria-labelledby="empty-title">
          <div className="empty-icon" aria-hidden="true">
            ↗
          </div>
          <div>
            <p className="eyebrow">At the starting line</p>
            <h2 id="empty-title">A foundation for what comes next.</h2>
            <p>
              No articles have been published yet. This local preview
              establishes the platform’s foundation. Editorial content and
              publishing tools will follow in later phases.
            </p>
          </div>
          <span className="phase-badge">Phase 01 · Foundation</span>
        </section>
      </main>
      <footer className="site-footer wrap">
        <p>
          {site.name}
          <span>Follow. Understand. Learn.</span>
        </p>
        <p className="footer-note">
          Independent by design.
          <br />
          Working name · Local development
        </p>
      </footer>
    </div>
  );
}
