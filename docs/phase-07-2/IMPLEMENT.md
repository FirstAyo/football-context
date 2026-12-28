# Football Context · Phase 07.2
## Public navigation, homepage, page headers and footer

Implement this checkpoint in the existing repository. Read root and applicable scoped AGENTS.md, the Phase 07 and 07.1 reports, design and architecture contracts, PROGRESS and DECISIONS. Inspect the shared reader components, CSS and actual rendered output before editing. Continue through implementation, visual review, corrections and tests. Stop after 07.2.

## Visual contract

Open both PNGs in this folder as images. The imagery, dates, names, marks and article counts are illustrative. Match the composition, typography hierarchy, accent colour, photo treatment, navigation and footer. Use live HTML text, links and controls. Never render either mockup as part of the app or crop its imagery for use as editorial assets. Use the written rules for responsive dimensions and where the images disagree. If your client cannot open PNGs, record this limitation and use the written spec. Do not claim an image comparison you did not perform.

Run the actual application. Use the existing populated demo at 127.0.0.1:3001 to drive design decisions. Check the original localhost:3000 separately. Capture before screenshots from both. Identify what controls the current two-row nav, large edition heading, 3-column layout, figure spacing, intrinsic image heights and raw form fields. Inspect computed styles, including any global article/prose styles leaking into cards. Correct the shared components and style boundaries. Keep public typography separate from rich text and admin styles.

Scope includes the shared public header and footer on every route, reusable story cards, full homepage, top of every public page type and Match Analysis filters and results. Preserve existing route names, navigable destinations and CMS functionality. Detailed article bodies, specialist directory tools and advanced admin configuration retain their later checkpoints.

## 1 · Shared design rules

- Use the existing local Space Grotesk heading and Inter UI/body fonts if present. Verify loaded fonts and actual weights in the browser. Use a strong available weight and tight spacing for display headings. No fake bold. Prefer small readable labels over decorative elements.
- White canvas, ink #101827, cobalt #2459E0, secondary #526079, fine rules #DCE3ED, dark navy #071830 footer. Dark mode uses #0A1220 canvas, #111E32 surfaces, #F1F5F9 text, #B2C0D4 secondary and #8AB4FF links. Respect current validated brand preferences and adjust for contrast. Implement through shared semantic tokens.
- Center 1280px max content width (excluding gutters). At 1440px target 80px outer margins. Use 16px gutters on phones, 24px on tablets and at least 32px on desktop. Shared left and right edges for header contents, features, sections and footer contents. Footer background spans viewport. Article body width stays independent.
- Use 4, 8, 12, 16, 20, 24, 32, 40 and 48px spacing tokens. Desktop grid gutters 20–24px. Section gaps 36–48px desktop and 24–32px mobile. Section heading to first item 16–20px. No stacked default margins, individual card top rules or white space reserved for missing metadata.
- Target 42–52px lead headline, 36–44px archive headings, 28–34px section headings, 20–24px story headlines, 14–16px navigation, 12–14px labels. Tight display line height around 1.1, card headings 1.2. Use responsive rem-based type. Preserve full meaningful titles at zoom.
- Borderless story groups with small 6–8px photo radii, high contrast text, restrained hover underline and keyboard focus. Keep filters visibly interactive. Avoid heavy shadows, pill collections, stock dashboard panels, auto-rotating slides and decorative animation.

## 2 · Navigation

Desktop has one aligned white or themed bar around 72px tall with a fine bottom rule. Place the compact, bold, tightly tracked wordmark on the left. Default visual split is football in ink and context. in cobalt. Respect configured name, custom logo and accessible name. Never append punctuation to arbitrary configured names. Keep the demo indicator separate, small, visible only in demo. Header utilities at right are search and a theme icon opening System, Light, Dark choices with current selection. Maintain persistence and system changes. Provide accessible button names, clear focus and comfortable hit areas.

Keep desktop links on one line with natural 20–24px gaps. Use ink text and cobalt active underline. Use the existing navigation configuration. Default structure is Latest, Leagues, Competitions, Teams, Transfers, Analysis, Knowledge Centre. Analysis exposes Match Analysis, Squad Analysis and Injury Updates where available. Knowledge Centre exposes the hub, Football Explained, Competition Guides, Tactics, History and Series as available. Keep landing pages reachable. Dropdowns work with click, touch and keyboard, close with Escape and outside click, return focus, and do not depend on hover. Keep search connected to the genuine search route.

Collapse before links collide, even with a longer brand or custom labels. Mobile uses a 56–64px row with wordmark, search and menu. Move theme choices into the drawer if needed. At 320px preserve all actions, touch targets and a visible demo indication. Use a scrollable modal drawer with close button, expandable groups, focus containment, background scroll lock, Escape and focus restoration. Provide a usable fallback for core links if JS fails.

## 3 · Homepage lead

Follow homepage.png. Begin the lead about 24px after the navigation on desktop, 16px mobile. Remove the oversized default edition banner and redundant visible Top stories heading from the feature area. Preserve a meaningful semantic homepage H1. A configured edition title can be a compact eyebrow or accessible heading. Do not delete the saved value.

Desktop uses a 2fr / 1fr grid with a 20–24px gap. Lead fills the left column. At 1440px with typical demo text the entire feature group should occupy roughly 480–550px in height. Place a strong gradient at the bottom of the photo, keep the subject visible, and render the category, primary linked headline and one short byline or fixture context line in the lower left with 24–32px inset. No text embedded in images. Use solid backing when the photograph cannot support contrast. Avoid repeating the fixture names in a second line.

Stack two supporting articles in the right column. Each uses a wide shallow image around 2.4:1, a compact blue category and a 1–3 line headline on the canvas. Omit summaries on this rail. Align the rail edges with the lead at normal content lengths. Grid sizing must depend on available space and readable text. Long titles may grow the layout. Do not hide text, make a fixed-height overflow trap or let portrait uploads stretch the lead.

At tablet widths use a full-width lead and two side-by-side supporting stories if the desktop rail no longer fits. At phone widths use the lead with a 16:9 photo, full 26–32px headline below it on solid background, followed by two horizontal thumbnail rows. Keep all three stories reachable without carousel interactions.

Respect manual curation, visibility, order and limits. Fill remaining slots deterministically from eligible published articles. For 2 stories use a balanced pair, for 1 use a single feature with a readable text panel, and for 0 use a short honest empty state. Never insert demo records into the original environment.

## 4 · Card and media contract

Build a shared media frame with fixed aspect ratio per variant. Regular story grids and Match Analysis use 16:9, mobile compact lists use 4:3 thumbnails around 104px wide, feature rail uses wide crops. Reserve dimensions before load. Fill the frame with object-fit cover using editorial focal position if available. Check portraits and landscape photos, avoid distorting faces. Keep article-body images and diagrams independent. No unrestricted intrinsic image height on index cards.

Use existing protected, eligible media URLs and responsive sizing. Prioritize only genuinely critical images. Never bypass the public media eligibility checks. For missing photos, use a designed category-specific graphic in the same frame or an intentional text-list variant. Avoid stock photos implying events that did not happen. Preserve attribution records. Keep required credits readable where required. Put optional full credits with the photo on its article page so handles do not interrupt every listing. Never remove required attribution just to improve alignment.

Card order is image, compact category/date line, linked headline, optional short summary. Use 8–12px after images and 4–8px before the headline. Keep metadata aligned across a row. Omit optional excerpts in compact layouts. Use one clear link per story with meaningful accessible name, avoid nested controls. Format dates like 20 Dec 2026 using semantic time elements. Distinguish kickoff dates from publication dates.

## 5 · Homepage beyond the lead

The mockup compresses the page. Retain all configured sections and their order. Use these defaults where no explicit settings override them.

- Latest stories uses the cobalt vertical accent, left heading and right View all link. Three aligned desktop stories across, two on tablet and compact single-column list on phones. Keep latest archive complete. Avoid accidental repeats of featured stories in the first row.
- Knowledge Centre uses a compact pale blue band with a subtle tactical pitch motif, a heading and direct educational links. In dark mode use a deeper blue surface. Keep the motif decorative, clear of text and omit it at narrow sizes.
- Use a short pre/post-match feature list for analysis, compact thumbnail rows for transfers and a lead-plus-list layout for explainers. Retain remaining configured categories and series with working archive links. Avoid repeating the same six tall cards for every section. Respect explicit limits.
- Place Teams and Competitions in two parallel directory groups on desktop. Each entry has a small approved crest or typographic initials, name and directional affordance. Use compact rows and a working link to each directory. Stack on phones. Preserve configured ordering and exclude ineligible entities.

## 6 · Page header variants

Use a shared set of page-header components. Inventory all current public routes, assign each a variant and list the mapping in the report. Keep one clear H1. Match the imagery to the page's subject. Never force an empty image banner.

| Page | Composition |
| --- | --- |
| Latest, transfers, injuries, category archives | Compact breadcrumb and title, short editorial introduction if supplied, then a featured story or results. Use a shallow editorial photo strip only when relevant. |
| Match Analysis | Follow match-analysis.png. Navy tactical hero, faint pitch photo on the right, breadcrumb and white title on the left with one line of useful description. Target 170–210px desktop, adapt to content on mobile. |
| Leagues, Competitions and Teams directories | Concise directory title and search or browse controls with a restrained brand accent. Show actual entries high on the page. |
| Individual competition and team | Identity header with eligible crest or monogram, name, verified context, optional relevant cover. Follow with links to populated editorial sections based on Phase 06 placements. |
| Knowledge Centre, Football Explained and topics | Use the pale blue tactical visual family. Offer direct entry to relevant topics, series or guides. |
| Series | Series title, introduction and published reading order. Link to the first available article. |
| Articles | Breadcrumb, category, full headline, optional standfirst and public author/date information. Existing editorial image and credit follow. Avoid a second archive masthead. Preserve the body for 07.3. |
| Authors | Public byline identity and optional bio above published work. No staff data. |
| Search, policy, contact, about, errors | Restrained text heading, relevant input or content immediately below. No decorative stadium banner. |

## 7 · Match Analysis

Replace the raw multi-line form with All analysis / Pre-match / Post-match links or accessible controls and a working Filters disclosure. Show an active underline. Desktop controls align on one row where space permits. Team, Competition and Season use real eligible choices, with searchable selection where useful. Preserve Kickoff date with clear timezone, Apply and Reset. Use 44px minimum control height, 8px radius, 12px spacing, accessible labels and visible focus. On phones collapse advanced filters by default and show the active count. Provide a clear way to remove filters. Preserve query parameters, pagination, history, noindex rules, direct links and server-rendered results.

Give all result images the same ratio. Show Pre-match or Post-match and a human-readable date, followed by headline. If needed, use one concise secondary line for competition and teams. Omit duplicate team names, raw database strings and repetitive status text. Never infer match status from article type. Include honest no-results recovery.

## 8 · Footer on every public route

Finish with a full-width deep navy footer, 40–48px vertical padding, same centered grid. Left column has reversed wordmark and configured tagline. Three compact link groups are Explore, Learn and Publication. Use existing configured footer links, published pages and eligible destinations. Hide unavailable links and empty groups. A thin translucent divider separates a bottom row with current year, publication name, available Privacy and Terms links, RSS and a real Back to top action. No fake contact links, social icons, policies or newsletters. On phones put branding above wrapping groups and a separate utility row. Check contrast, wrapping and focus in both themes.

## 9 · Engineering boundaries

One shared production-ready UI for both environments. No demo-only redesign or hardcoded stories, image paths, counts, aliases, fixed dates or domains. Existing CMS, routing, SEO, permissions, published snapshots, noindex, staff isolation, worker and media controls must keep working. Use existing styling and icon resources. Do not reset, reseed or overwrite either database, media, owner, MFA or Docker volumes. Use isolated tests for unusual content. No GreenBall360 access, advertising, deployment, commit, push or later checkpoint work.

## 10 · Prove the result visually

Use the existing browser harness. Save separate before/after evidence under test-results/phase-07-2/. Open and inspect the actual screenshots. Compare the rendered home and Match Analysis side by side with both references. Fix visible discrepancies and rerender. Do not use pixel equality against generated images. Compare hierarchy, spacing, crop consistency, alignment and reading order. Do not accept screenshot creation alone as visual review.

- At 1440×900, normal zoom, default demo data, verify a one-row header, the full lead headline, both supporting headlines and the start of Latest stories visible without scrolling. Measure element bounds. No empty rectangle under the lead. Check 1280×800 and 1920×1080 too.
- At 390×844 show the wordmark, search, menu, lead title and start of supporting content. At 320px verify no horizontal page overflow, inaccessible filter or clipped title.
- Test 320, 390, 768, 1024 and 1440 CSS px in both themes. Capture full page and viewport for home and Match Analysis. Include open menu, open filters, footer, representative hero variants, long article titles, missing media and original empty state. Inspect both desktop and phone crops.
- Assert equal regular image heights within a row, including mixed portrait/landscape sources, within 2 CSS px. Check long labels, 0–3 featured stories, custom brand, keyboard navigation, touch, focus return, theme persistence, meaningful link names, reduced motion, zoom/reflow, automated accessibility and overlay contrast. Document any unverified manual checks.
- Check filter results against actual published content, history navigation, search, links, publication visibility and media protection. Run lint, strict TypeScript, production build, unit, relevant integration and browser regressions. Explain the earlier 39 versus 76 integration results by identifying suites run and omitted. Do not weaken assertions. Report retries honestly.
- Verify both Docker environments serve the updated shared UI while keeping their own data. Leave both running. Update progress, decisions and docs/PHASE_07_2_REPORT.md. Include actual screenshots, measured results, checks, differences from concepts, limitations and local review URLs. Provide a small review set containing desktop and mobile home, Match Analysis, drawer and footer so the owner can review without sorting through the full matrix. Keep Phase 07 open for review.
