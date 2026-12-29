# Product requirements

## Purpose and scope
Independent football news, analysis and knowledge platform (working name Football Context). New content only; existing GreenBall360 articles and URLs stay unchanged. No reader account is required for reading. Integration links from GreenBall360 to fixture-specific published analysis; no competition game, odds, gambling or rewards on this site. Independent business, domain, repository, database, authentication, infrastructure and monetization.

## Launch editorial taxonomy
| Category | Scope |
|---|---|
| Football News | Verified club/competition developments and announcements |
| Transfer News | Confirmed deals, clearly labeled credible reports, contracts and reviews |
| Match Analysis | Previews, head-to-head, form, tactical analysis, post-match reports |
| Injury Updates | Verified injuries, availability and suspensions; dated updates |
| Squad Analysis | Depth, positional roles, recruitment and seasonal assessments |
| Football Explained | General rules, terminology, metrics, regulations, finance and processes |
| Competition Guides | Specific competition formats, qualification, seeding, draws and regulations |
| Football Tactics | Formations, pressing, roles and tactical ideas |
| Football History & Records | Verified historic events, records and club/competition history |

Categories editable in admin; avoid empty public archives. Proposed content mix 60% evergreen / 40% timely or seasonal; no mandatory article count, no mass low-quality content. Start with major European leagues/UEFA plus selected international competitions; expand by editorial capacity. Research original content with reliable sources, verified dates, image rights/credits, authorship, corrections and AI disclosure policy. No content import from GreenBall360.

## Information architecture
- Home: featured stories, latest, match analysis, transfers, knowledge centre, injuries, squad analysis, optional newsletter. Configurable ordered/visible sections and curated or automatic article selection.
- Desktop: Latest, Leagues, Competitions, Transfers, Analysis, Knowledge Centre, More; search and appearance controls. Mobile: accessible menu/disclosure with same destinations. Logo returns home. Menus/footer editable through guarded admin UI, with safe destinations and validated nesting.
- Knowledge Centre: Rules, Tactics & Formations, Competitions & Qualification, Statistics, Transfers & Contracts, Finance, Player Roles, History, Regulations, Glossary. Curated topic hubs and ordered series; e.g. Champions League Explained. These link to existing original articles, never duplicate bodies.
- Competition directory lists all active/publishable competitions; league directory filters domestic leagues from the same model. Individual hubs include original overview, About Competition, News, Match Analysis, Guides, History & Records; optional other configured sections as supported. Later fixtures/results/standings/statistics only with accurate data and licensing. Team hubs use similar section model, e.g. overview/news/squad/transfers/injuries/analysis/history. Avoid empty placeholders, thin indexed pages and fabricated stats.
- Each article: headline/subtitle, authors, published/meaningfully updated dates, reading time, credited featured media, semantic body, optional TOC and reading progress, accessible top link, share links, related articles, entities, sources, author bio, report error, series previous/next. Responsive tables and readable content; support Markdown import/export and rich text.
- Search: accessible suggestions, results and filters by category/team/competition, paginated crawlable archives. No search indexing by default.

## Canonical route plan (proposed baseline)
| Purpose | Path |
|---|---|
| Home/latest/article | `/`, `/latest`, `/articles/[slug]` |
| Generic category | `/category/[slug]` |
| Dedicated category hubs | `/transfers`, `/injuries`, `/match-analysis`, `/football-explained` |
| Knowledge topics | `/football-explained/[topic]` |
| Competitions | `/competitions`, `/competitions/[slug]` |
| League directory | `/leagues` (same competition model; optional `/leagues/[slug]` redirect to canonical competition) |
| Team directory/hub | `/teams`, `/teams/[slug]` |
| Series | `/series`, `/series/[slug]` |
| Glossary/author/search | `/glossary`, `/authors/[slug]`, `/search?q=...` |
| Admin | Local: `/admin`; production: dashboard at `ADMIN_ORIGIN/` with clean page paths (see ARCHITECTURE) |

Use dedicated landing routes as canonical for their equivalent category, redirect duplicates. Hub tabs may use accessible anchor links or dedicated crawlable subroutes only if genuinely useful, with clear canonical/indexing strategy. Article slugs globally unique; preserve redirects on changes. No GreenBall360 migration redirects.

## Publishing workflow and admin

### Administrative access and domain requirements (user-confirmed)

The public platform and administrative dashboard use separately configurable origins. Production admin is served on its own subdomain with clean URLs, such as a root dashboard and `/articles`, while the local Docker workflow uses `localhost:3000/admin` (port configurable). Example domains are illustrative; neither the production name nor the provisional display brand is fixed. Initial implementation stays one modular Next.js application with independent public/admin layouts and reusable domain services, preserving a later independent-deployment path without a major domain rewrite.

Nginx/Caddy host routing and application checks must prevent production admin pages, authentication and privileged endpoints from operating through public or unknown hostnames. Admin access requires server-side authentication, role/ownership permissions, CSRF protections and privileged MFA support in the identity phase, enforced before privileged production use. Administrative sessions use secure host-only cookies and are never shared with the public website. Local shared-origin convenience does not demonstrate production cookie isolation.

Admin pages, login/errors and private responses remain noindex and uncached. Administrative layouts exclude public advertising and unnecessary marketing scripts and support separate headers/CSP and rate-limit policies. ARCHITECTURE defines origin/path mapping and future separation; SEO_QUALITY/ROADMAP allocate automated host/auth/route protection tests. Phase 02 implements these identity boundaries and a minimal protected entry; the full administrative workspace remains Phase 03. Authentication UI, MFA and local capture email are included now by the explicit Phase 02 request.

### Workflow and permissions

Owner/admin/editor/writer (granular permissions; optional SEO specialist later). Writers draft and submit; editors request changes/approve/schedule/publish; owners/admins manage settings and roles. Audit sensitive actions, keep revisions and private previews. Use autosave and recovery, media library with rights/alt text, SEO preview/checklist, editorial calendar and scheduled publishing, sources, multi-author attribution. Use TipTap with sanitized rendering, tables, headings, lists, images, citations and Markdown import/export. Only eligible published articles publicly available. Do not expose drafts, approved-only or future scheduled content.

Admin modules: overview with real metrics, articles and bulk actions, editorial calendar, categories/tags, topics/series, media, authors/team/permissions, football teams/competitions/seasons/fixtures, integration manager, navigation/homepage/footer/site pages/brand settings, redirects and SEO, audit logs, settings. Newsletter subscription may be launched with real consent/unsubscribe and provider; campaigns, analytics dashboards beyond available data, comments/moderation, personalization and monetization controls can be staged. No inert buttons or fake data in production.

### Content placement
Article editor selects primary category; optional many competitions/teams/topics/series/tags; optional linked fixtures. For each competition select one or more supported page sections (default suggested by category, authorized manual override); separate assignments for each competition. Example: Champions League qualification guide -> Competition Guides + UCL Guides + Champions League Explained chapter 2; introductory article can be primary About. Match preview -> Match Analysis + UCL Match Analysis + teams + fixture. Show prepublish destination preview; curated placements per homepage/hub; bulk edits with validation and audit. Preserve one canonical article URL everywhere. Disabled sections do not render; admin warns about affected assignments. Overview assembles published content plus curated About, not duplicate article bodies.

## Essential pages
About, team/authors, contact, editorial standards/corrections/fact checking, sources/methodology, AI usage, advertising disclosure, privacy, terms, cookies/preferences, copyright, accessibility, archive, RSS, HTML sitemap, network (truthful optional sister relationship), advertise/write for us where operational. Editable pages; no invented staff, contacts or legal claims. Review actual policies before public launch.

## Later scope
Licensed live scores, results, standings, richer statistics, player profiles/comparisons, reader accounts/bookmarks, personalized feed, comments, multilingual, mobile app, premium products. No external football provider required at launch. Monetization only after genuine editorial/publisher compliance, no approval guarantee.
# Phase 04 implementation note

The user-authorized editorial CMS and private media library now implement draft articles, categories/tags/topics/series, independent authors, safe structured editing, autosave/conflicts/revisions, attribution/rights and authenticated previews. [PHASE_04_REPORT](PHASE_04_REPORT.md) records implementation/evidence and bounds. These do not publish content: public discovery, publishing approval/scheduling and football entity placement remain their assigned later phases. Earlier product requirements below remain authoritative for those future phases.


## Phase 05 editorial operations — implemented contract

Support owner direct publication and independent staff review with granular permissions. Working lifecycle and public availability are independent; publication exposes a frozen approved revision and complete public metadata. Assign staff responsibilities independently of public author profiles. Provide review queue/exact preview, private notes, task/deadline management, month/agenda calendar, durable schedules/failure recovery, own notifications and real operational overview counts. Do not introduce public article pages or anonymous content API before Phase 07. See DATA_MODEL for transitions and PHASE_05_REPORT for actual verification and limitations.

## Phase 06 administrative football delivery

Functional Football Data destinations: Competitions, Teams, Seasons & editions, Fixtures. Directories support bounded search/filter/sort/pagination and authorized create/edit/archive/restore/unused deletion. Entity pages expose verified editorial metadata, optional library logo/cover, season relationships, supported section configuration and authorized primary/featured curation. Seasons retain exact historical memberships across multiple competitions. Fixtures are manually maintained independent matches with stable identifiers and explicit lifecycle/timezone handling.

Article football controls are optional and collapsed by default. Select multiple competitions/teams with independently confirmed sections, multiple fixtures and match editorial types. Suggested sections are editorial defaults, require explicit confirmation, are limited to enabled supported destinations and never overwrite manual choices on category changes. Primary About/featured/pre-match flags are requests; authorized curation is a separate deliberate action. The read-only destination preview compares current edition and proposed revision, removed destinations, category/topics/series, canonical URL, requests and eligibility warnings.

Default competition sections: Overview, About Competition, News, Match Analysis, Guides, History & Records, Transfer News, Injury Updates, Squad Analysis, Football Tactics. Teams support all corresponding sections except Guides; About Team and Transfers labels apply. Labels/descriptions/order are editable; section keys remain stable. Disabling populated sections requires impact confirmation and retains relationships. Public hubs and routes remain Phase 07; no public redesign, live scores, synchronization or live partner integration is delivered here.

## Phase 07 public delivery contract
Use the active immutable publication for every discovery surface. Serve canonical /articles/[slug] pages, dedicated category destinations, ordered learning paths and verified football hubs. Require bounded PostgreSQL search and crawlable pagination. Public delivery must reflect worker transitions without stale caches. Expose only eligible display derivatives. Site settings require audited staff permissions, constrained layouts and preview. Keep indexing disabled until deployment and content checks both pass. Verify empty and populated installations separately at 320, 390, 768 and 1440 pixels in both themes.

## Phase 07.3 article reading contract

One canonical edition supports standard editorial, analysis and evergreen guide presentation. Use published category keys and eligible edition relationships. Display sources, correction notices, author details, first publication and meaningful update information only when the publication contains them. Present fixture status separately from analysis type. Series uses existing editor ordering and current public visibility. The article variants add no required field, body templates, inferred football data, marketing scripts or new accounts.

## Phase 07.6 Website customization

Authorized owners manage brand, navigation, homepage, Knowledge Centre curation, directory presentation and footer in the Website workspace. Review exact saved drafts before deliberate publication. An earlier website edition can become a new draft. Institutional pages are edited and published independently. Website links use stable supported destinations and preserve canonical article URLs.
