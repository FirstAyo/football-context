# Phase 07.2 · Public website visual redesign

The shared public reader has a new masthead, homepage, page headers, story-card system, Match Analysis archive and footer. The populated [demo](http://127.0.0.1:3001) and [main development site](http://localhost:3000) use the same production build and independent databases and media stores. Visual acceptance is open for owner review.

## Review images

| Surface | Before | After |
| --- | --- | --- |
| Demo home, 1440 × 900 | [Before](../test-results/phase-07-2/before/demo1440home.png) | [Viewport](../test-results/phase-07-2/after/home-1440-light.png) · [Full page](../test-results/phase-07-2/after/home-1440-light-full.png) |
| Demo home, 390 × 844 | [Before](../test-results/phase-07-2/before/demo390home.png) | [Viewport](../test-results/phase-07-2/after/home-390-light.png) |
| Demo Match Analysis, 1440 × 900 | [Before](../test-results/phase-07-2/before/demo1440match.png) | [Viewport](../test-results/phase-07-2/after/match-1440-light.png) · [Full page](../test-results/phase-07-2/after/match-1440-light-full.png) |
| Demo Match Analysis, 390 × 844 | [Before](../test-results/phase-07-2/before/demo390match.png) | [Dark viewport](../test-results/phase-07-2/after/match-390-dark.png) |
| Drawer, open filters and footer | | [Drawer](../test-results/phase-07-2/after/drawer-390-dark.png) · [Filters at 320px](../test-results/phase-07-2/after/filters-320-dark.png) · [Footer](../test-results/phase-07-2/after/home-1440-light-footer.png) |
| Main empty homepage | [Before](../test-results/phase-07-2/before/main1440home.png) | [Desktop](../test-results/phase-07-2/after/empty-home-1440-light.png) · [320px](../test-results/phase-07-2/after/empty-home-320-light.png) |

### Visual comparison

Opened the rendered browser captures alongside the [homepage](phase-07-2/homepage.png) and [Match Analysis](phase-07-2/match-analysis.png) concepts. The old desktop homepage used a 127px two-row header and a roughly 1,422px feature area. A full-width navigation row, oversized edition heading, inherited figure margins, intrinsic image heights and an auto-sized grid pushed stories below the first screen. The redesign uses a 72px single-row header, a 2:1 feature group, a compact text hierarchy, fixed media proportions and a cobalt rule for section headings.

At 1440 × 900 the feature spans y=97–601, a 504px height. The lead headline ends at y=530, the second support ends at y=601 and Latest stories starts at y=649. The starts of Latest stories at 1280 × 800 and 1920 × 1080 measured y=607 and y=655. At 390px the header is 62px tall, the full lead title ends at y=400 and Latest starts at y=658. The Match Analysis hero is 190px tall at desktop size and the first result row starts at y=462. Same-row regular image heights differed by at most 0.016px in the inspected desktop runs. Browser font checks confirmed Space Grotesk 700 for story headlines and Inter 900 for the wordmark.

The concepts use illustrative photographs, ordering, policy links and card counts. The app uses the supplied demo's eligible editorial photographs and current publication settings. The Match Analysis hero uses an overhead pitch photo with a decorative tactical diagram. Cards follow the specified 16:9 ratio. The homepage continues through the configured editorial and entity sections. The footer reflects eligible pages and available destinations.

The first comparison found an unwanted black border around a phone heading and a Match Analysis hero crop that cut through a player. The next renders show the cobalt rule and the overhead pitch. A mobile drawer screenshot exposed a desktop dropdown rule leaking into the drawer. The drawer groups now expand inside the document flow.

## Implementation and route inventory

| Routes | Shared presentation |
| --- | --- |
| / | Configured feature order, protected lead and supporting imagery, responsive story groups, education links, team and competition lists |
| /latest, /transfers, /injuries, /category/[slug] | Compact breadcrumb/title and published results |
| /match-analysis | Navy tactical header, linked type tabs, native advanced filters and uniform cards |
| /leagues, /competitions, /teams | Compact directory title and browse/search controls |
| /competitions/[slug], /teams/[slug] | Identity monogram, public context and eligible placement links |
| /knowledge, /football-explained, /football-explained/[slug] | Tactical learning header and linked educational content |
| /series, /series/[slug] | Series header and published reading order, with a start link on a published series |
| /articles/[slug] | Article breadcrumb, headline, standfirst where present, public byline, date and protected credited image |
| /authors/[slug] | Public author header and published articles |
| /search, /about, /contact, /editorial-policy, /corrections-policy, /privacy-policy, /terms-of-use, unknown paths | Text-first title and direct access to the intended form, text or return link |
| /media, /rss.xml, /sitemap.xml, /robots.txt | Asset/feed/metadata endpoints with their existing response contracts |

Public components and CSS live in `src/app/(public)`. The responsive masthead uses native details and a modal drawer, and the stored theme choice works with system preferences. Match choices come from eligible published fixture relationships. Server reads remain in `src/server/editorial/published.ts` and `src/server/football/published.ts`. Public hub section links use active public sections with published placements. Error routing uses a public 404 within the shared reader and a standalone root fallback for framework-level failures. The browser harness is `scripts/demo/review-reader.mjs`, with theme and menu selectors updated in the existing demo and public browser specs.

## Engineering verification

| Check | Result |
| --- | --- |
| Docker production build | Passed, including static generation, TypeScript and standalone image assembly |
| Strict TypeScript | Passed via `npm run typecheck` |
| ESLint | Passed with a zero-warning budget |
| Unit | 27 passed, 0 failed |
| Isolated integration | 76 passed, 0 failed across identity 22, editorial/media 15, publishing workflow 21 and football 18 |
| Main foundation Playwright | 4 passed, including reflow and axe at 320, 768 and 1440px and the 404 return link |
| Main smoke | Passed HTTP, local noindex, skip link, robots, real DB health, empty state and absent routes |
| Demo data verification | 59 articles, 55 published, 4 nonpublic, 55 images, 24 teams, 8 competitions, 3 seasons, 16 fixtures and 5 authors. Reserved image and nonpublic slugs verified. |

Phase 07.1 ran the workflow and football suites, which explains its count of 39. The full 76 includes the identity and editorial/media suites as well. Integration tests create isolated test databases. Both local runtime Compose stacks were resumed using their existing databases and volumes. App services were refreshed from one built image without running app migrations, seed or refresh operations on either runtime database.

Early production verification found an unused import and a database read during framework error prerendering. Corrected both before the final build. ESLint caught a ref access in a render-defined callback, which was replaced with the current event target. The first reader run finished the viewport matrix and then raced history navigation during the Match Analysis filter test. The rerun waits on and asserts the actual filter URLs and result counts.

## Review boundaries

The existing publication settings provide a configurable text wordmark and colors. There is no public logo or per-image focal-point field in the current settings and media contracts. The reader uses eligible photos, center crops and identity monograms. The long-label and feature-count stress checks modify an isolated browser DOM. They leave stored settings and curation unchanged. Automated axe coverage and keyboard tests cover the listed screens in Chromium. Screen-reader behavior, physical-device browsing, browser zoom through a native browser interface and a full WCAG audit remain manual checks. See the viewport and interaction results below.

Phase 07 remains open for owner review. Article body redesign and later checkpoints are outside this delivery.


## Reproduce and review

On Windows PowerShell or Linux, run the checks in the existing Compose environment. Start existing runtime dependencies before refreshing the app image if either stack is stopped.

```sh
docker compose build app
docker compose up -d --no-deps --no-build --wait app
docker compose --env-file .env.test -f compose.test.yaml --profile checks up -d --wait db storage mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools sh -c 'npm run typecheck && npm run lint && npm test && npm run test:integration'
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
node scripts/demo.mjs check
```

The demo image was refreshed by tagging the built app image with the existing demo Compose app name and running Compose with `--env-file .env.demo -p <existing demo project> -f compose.yaml -f compose.demo.yaml up -d --no-deps --no-build --wait app`. The isolated test infrastructure was stopped after checks, with all volumes retained.

Run `scripts/demo/review-reader.mjs` with the existing Playwright container and the repository scripts mounted at `/app/scripts`. Mount `test-results` at `/app/test-results`. Join the target app container network namespace. Use `PORT=3001` on the demo container network to expose the demo loopback origin through the harness relay. Use `PORT=3000` on the main app container network for the original empty state. `REVIEW_INTERACTIONS_ONLY=1` reruns the demo interactions without recapturing the viewport matrix.

For manual review, open the demo at 1440px and at 390px, switch themes, and open Analysis and Knowledge Centre with pointer and keyboard. On a phone-sized viewport, expand a group and close the drawer using Escape or Close menu. Open Match Analysis, pick Pre-match or Post-match, choose an eligible filter, apply it, use browser Back, and clear filters. Check both the featured lead and a fallback card on a page with missing media. The main site shows the compact empty state with the same public header and footer.

## Final browser results

The demo harness exited successfully after 28 viewport and theme combinations, and the main harness exited successfully after eight. Each combination captured the viewport and full page. Both reports recorded zero issues. The sampled axe WCAG A/AA rule sets returned zero violations on home and Match Analysis at 320 and 1440px in both themes in each environment. Measured layouts showed no horizontal document overflow, broken editorial images or empty link names. See [demo metrics](../test-results/phase-07-2/demo.json) and [main metrics](../test-results/phase-07-2/main.json).

Interaction checks passed for desktop keyboard dropdown dismissal, phone touch drawer, submenu flow, Escape and focus return, theme persistence, four pre-match results, team filtering and URL/history restoration. Supplemental Chromium checks passed for no-JavaScript core navigation, reduced-motion drawer focus containment, Back to top, the post-match tab and filtered noindex. The harness opened the article, search, knowledge, team directory, competition, series and category views and checked one H1 on each. Four nonpublic article URLs and an invalid media URL returned 404.

An intermediate stress screenshot exposed a navigation collision with a long site name and navigation label. The masthead now observes both rendered widths, reserves room for search and theme utilities, and moves links into the drawer before overlap. The final rerun passed the one-, two- and three-feature long-content cases at 320, 390 and 1440px. Opened the revised [desktop](../test-results/phase-07-2/after/long-feature-1440.png) and [320px](../test-results/phase-07-2/after/long-feature-320.png) captures and confirmed the wordmark, search and menu fit, the title wraps fully, and the Demo indicator remains visible. The original empty site supplies the zero-story case. See also [fallback artwork](../test-results/phase-07-2/after/missing.png), [league](../test-results/phase-07-2/after/league.png), [knowledge](../test-results/phase-07-2/after/knowledge.png) and [article](../test-results/phase-07-2/after/article.png).

Both runtime app containers reported healthy and the exact same final Docker image ID. Final image build, strict compilation and zero-warning lint succeeded after the masthead correction. The full integration and unit suites ran before that final presentation-only correction. Visual approval remains the owner's decision.
