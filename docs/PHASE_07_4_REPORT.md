# Phase 07.4 · Football discovery

## Scope and baseline

Phase 07.4 extends the Phase 07.2 reader and Phase 07.3 article presentation with public competition and team discovery. The work uses the existing Football Context checkout and shared application image. All five supplied PNGs were opened as design references. Before changes, the demo used text-oriented directory lists, a generic single-grid hub, and type query links on Match Analysis. The baseline includes 24 real Chromium screenshots, including the old pre/post query views. Prior browser coverage included 30 unit tests, 79 integrations and 16 isolated HTTPS cases. The remaining long-form analysis scenario is exercised in the isolated browser suite for this checkpoint.

## Routes and data semantics

| Route | Implementation |
| --- | --- |
| [Competitions](http://127.0.0.1:3001/competitions), [Leagues](http://127.0.0.1:3001/leagues) | One directory family. Leagues filters the Phase 06 domestic-league classification. Format, public name, short name and explicit public alternative names use eligible rows. |
| [Teams](http://127.0.0.1:3001/teams) | A–Z with a stable slug/ID tie-break, 12 per page, searched in PostgreSQL. Competition selection uses eligible memberships, and season selection narrows the same membership. All seasons means eligible nonarchived seasons. |
| [Competition overview](http://127.0.0.1:3001/competitions/coastal-league), [Section](http://127.0.0.1:3001/competitions/coastal-league?section=match-analysis) | Canonical competition hubs with `section` for configured sections, `all` for combined coverage, and `members` for the paginated membership view. Season selection scopes memberships and leaves editorial placements independent. |
| [Team overview](http://127.0.0.1:3001/teams/harbour-athletic), [Section](http://127.0.0.1:3001/teams/harbour-athletic?section=news) | Same identity and coverage hierarchy, with eligible competition/season memberships. `section=memberships` opens the full membership list. |
| [Historical membership](http://127.0.0.1:3001/competitions/coastal-league?section=members&season=2025-26) | Uses stored season key and rows. Default uses the explicit current season when present, then the latest eligible stored start/key. |
| [Match Analysis](http://127.0.0.1:3001/match-analysis), [Pre-match](http://127.0.0.1:3001/match-analysis/pre-match), [Post-match](http://127.0.0.1:3001/match-analysis/post-match) | Distinct HTML archives. Type comes from the live eligible fixture joined to the published relationship. General Match Analysis category content can appear in the unfiltered all archive. |
| [Canonical analysis article](http://127.0.0.1:3001/articles/demo-harbour-athletic-v-westmere-the-space-behind-the-first-press) | Every article keeps `/articles/[slug]`, including multi-hub placements and both analysis types. |

Directory GET keys are `q`, `format`, `competition`, `season` and `page` as applicable. Team season options depend on the submitted competition. Hub archive keys are stable section keys and retain configured labels/order. Unknown or invisible entities and unsupported sections return 404. An active entity's historical slug reservation redirects to its current canonical URL and retains supported selections. Former hub `?page=N` coverage URLs continue to resolve in combined coverage. Analysis keeps `team`, `competition`, `season`, UTC `date` and `page`. The old exact type parameter redirects from the all archive to the equivalent dedicated path with valid selections and page intact. A known public name is still accepted, while generated options use slugs and season keys. Unsupported choices are cleared or result in an honest empty view. Forms and filters work without JavaScript.

## Presentation and data boundaries

Directory cards use protected thumbnails for ready marks or neutral initials. The demo has no curated entity-directory feature setting, so browse results start directly below the controls. Entity heroes use verified CMS overview and an eligible cover when supplied. The demo uses the navy identity surface and decorative pitch. The hub separates a featured or recent lead, configured topic sections and actual memberships. About respects the active primary; repeated articles are omitted from later overview cards and remain accessible in their section archive. Analysis shows a selected primary when one is in the first window, or the latest eligible analysis with fixture context. The feature is taken out of the same page's grid, so advancing pages never drops a row. The three type archives use six editions per page.

Server reads select eligible public identities and use bounded SQL. The ranking of per-section highlights partitions on configured published section key, then limits to six candidate editions per section. Hub feature queries confirm an active placement before honoring explicit feature order. Match filters share a normalized publication-fixture relationship predicate. Team matches either participant, and team, competition, season, date and type apply to the same fixture row. Fixture status is reported separately from the editorial type. Unknown scores, external aliases and provider data are absent. Withdrawn editions and archived identities are filtered by the existing live publication and entity gates. There is no new durable cache, schema or dependency. Protected display and thumb responses continue to enforce existing media eligibility.

Editors use the existing studio to set entity visibility/readiness, optional public descriptions and media, competition seasons and team membership. In the article editor, choose the canonical primary category, confirm applicable team/competition placement sections, set the explicit fixture relationship type and publish the saved revision through the established review workflow. Curators can set the primary About or fixture analysis, order featured stories and change enabled section labels/order in the football workspace. Working edits and pending selections are private until the applicable reviewed edition becomes public.

## Visual comparison

The competition reference uses optional featured identities and illustrated marks. The implementation places actual identities first and uses neutral initials for missing marks. The teams reference uses short rows and alphabetical grouping. The implementation uses A–Z pagination with a real competition and season filter. The hub references use panoramic entity covers and accented editorial headings. The demo has no eligible hub-specific covers, so the current navy heroes use the shared tactical motif and actual descriptions. The Match Analysis reference uses a tactical banner, dedicated type links and a feature-plus-context composition. The demo uses its eligible photo and verified fixture details. Photos are illustrative according to their stored editorial metadata.

During the first browser review, the hub feature rail pushed the lead title low, and the analysis feature heading wrapped unnecessarily on phones. The second pass tightened the desktop rail to a 3:1 lead crop, kept the phone story image at 16:9, shortened the analysis feature heading and clarified active navigation. The final desktop competition and team heroes measured 192px and the analysis banner 190px. Directory controls and results, hub feature content and the analysis photo start inside the first desktop viewport. On a 390px phone, the archive feature photo starts before the fold and its title continues below it. The 320px Unicode stress capture shows the title and tabs wrapping with the entire text available.

The 112 populated comparisons cover seven widths from 320px to 1920px in both themes. Measured headings use loaded Space Grotesk at 700 weight and 44px desktop or 32px phone in the sampled page families. Cards in the same row differ in media height by at most 0.016 CSS px. Local browser response-start measurements ranged from 15 to 437ms (mean 56ms). These are local lab samples with mixed warm-up state. The isolated inference from PostgreSQL plans is limited to small relationship queries: the team lookup used `football_membership_team_idx` (0.215ms) and the typed fixture lookup used an index-only scan on `football_publication_fixture_reverse` (0.235ms).

## Screenshot selection

| Page | Before | Final desktop | Final phone |
| --- | --- | --- | --- |
| Leagues | [Before](../test-results/phase-07-4/before/leagues-1440.png) | [Light](../test-results/phase-07-4/after/leagues-1440-light.png) | [Dark](../test-results/phase-07-4/after/leagues-390-dark.png) |
| Competitions | [Before](../test-results/phase-07-4/before/competitions-1440.png) | [Light](../test-results/phase-07-4/after/competitions-1440-light.png) | [Dark](../test-results/phase-07-4/after/competitions-390-dark.png) |
| Teams | [Before](../test-results/phase-07-4/before/teams-1440.png) | [Light](../test-results/phase-07-4/after/teams-1440-light.png) | [Dark](../test-results/phase-07-4/after/teams-390-dark.png) |
| Competition hub | [Before](../test-results/phase-07-4/before/competition-1440.png) | [Light](../test-results/phase-07-4/after/competition-1440-light-full.png) | [Dark](../test-results/phase-07-4/after/competition-390-dark.png) |
| Team hub | [Before](../test-results/phase-07-4/before/team-1440.png) | [Dark](../test-results/phase-07-4/after/team-1440-dark-full.png) | [Light](../test-results/phase-07-4/after/team-390-light.png) |
| Match Analysis | [Before](../test-results/phase-07-4/before/analysis-1440.png) | [Light](../test-results/phase-07-4/after/analysis-1440-light-full.png) | [Light](../test-results/phase-07-4/after/analysis-390-light.png) |
| Pre-match | [Before](../test-results/phase-07-4/before/pre-1440.png) | [Light](../test-results/phase-07-4/after/pre-1440-light.png) | [Open filters](../test-results/phase-07-4/after/filters-open-390.png) |
| Post-match | [Before](../test-results/phase-07-4/before/post-1440.png) | [Light](../test-results/phase-07-4/after/post-1440-light.png) | [Dark](../test-results/phase-07-4/after/post-390-dark.png) |
| Isolated long-form analysis | New test data | [Desktop](../test-results/phase-07-4/after/isolated-long-analysis-1440.png) | [Phone](../test-results/phase-07-4/after/isolated-long-analysis-390.png) |

Additional captures show [historical members](../test-results/phase-07-4/after/historic-members-1440.png), the [competition](../test-results/phase-07-4/after/competition-section-1440.png) and [team](../test-results/phase-07-4/after/team-section-1440.png) sections, [page two of analysis](../test-results/phase-07-4/after/analysis-page-2.png), [main-site empty state](../test-results/phase-07-4/after/empty-teams-320-light.png), [320px long labels](../test-results/phase-07-4/after/long-identity-section-320.png), [homepage](../test-results/phase-07-4/after/homepage-390.png) and the [existing canonical article](../test-results/phase-07-4/after/existing-canonical-analysis-390.png).

## Engineering and regression verification

| Check | Actual result |
| --- | --- |
| `docker compose build app` | Production Next.js build passed. Both runtime services run the same resulting image. |
| `npm run audit:types`, `npm run typecheck`, `npm run lint` | TypeScript 5.9.3, 233 files and zero language-service diagnostics. Strict compilation and ESLint passed with zero warnings. No live VS Code Problems panel was inspected. |
| `npm test` | 32 passed, including two new URL normalization and fixture selection tests. |
| `npm run test:integration` | 81 passed on the isolated DB: 22 identity, 16 editorial/media, 21 workflow and 22 football. Adds two discovery cases to Phase 07.3's 79. |
| `npm run db:generate` and Compose `config --quiet` | 58 tables, no migration drift. Main and isolated Compose configurations passed. |
| `npm audit --package-lock-only --audit-level=low` | Zero vulnerabilities reported. |
| Main smoke and foundation Playwright | Smoke passed; four of four browser tests passed in 16.5 seconds. |
| Isolated HTTPS Playwright | 15 passed and one owner MFA setup timeout in 8.5 minutes. The [focused workspace rerun](../test-results/phase-07-4/workspace-retry.log) passed both writer and owner in 1.2 minutes with fresh isolated invitations. All 16 distinct scenarios have passing results across the two runs. |
| `node scripts/demo/review-discovery.mjs` through the local Chromium runner | 112 populated demo and 24 main empty-state cases passed. Zero reported issues. Includes axe, keyboard navigation, system theme, no-JavaScript controls, no external requests, image/reflow checks, canonical links, historical seasons, legacy redirects, analysis paging and browser history. |

Engineering commands ran inside the isolated Compose tools image using `docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools`. Regression evidence is in the [engineering log](../test-results/phase-07-4/engineering.log), [HTTPS browser log](../test-results/phase-07-4/https-regression.log), [demo matrix](../test-results/phase-07-4/demo.json), [main matrix](../test-results/phase-07-4/main.json), and [query plans](../test-results/phase-07-4/query-plans.log). The HTTPS suite uses the repository's `scripts/browser-https.sh` Playwright runner with the existing test-host TLS proxy. Its football test publishes fictional test-only content through the existing CMS and verified edition workflow. The focused Phase 07.3 analysis follow-up covers three headings, an original test diagram with caption, a wide table, two related stories, a desktop contents rail and a mobile contents drawer. The phone table can scroll in its own region. Short column labels can wrap in the existing reader table style.

Run the HTTPS browser suite after the isolated database, storage, app, proxy, worker and mail container are healthy. Prepare disposable invitations before rerunning cases that enroll staff. The empty-state foundation reflow cases run separately on main.

```sh
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -v ./tests:/app/tests:ro browser sh scripts/browser-https.sh --grep-invert 'foundation reflows'
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
```

For the matrix, run the following Docker command from the repository with the existing browser image. Replace `<demo-app-container>` with the app container from the configured demo Compose project. The harness relays the demo's configured 3001 origin to the app's internal port 3000. For main, use `container:football-context-app-1` with `PORT=3000`.

```sh
docker run --rm --shm-size=1g --network container:<demo-app-container> -e PORT=3001 -v ./test-results:/app/test-results -v ./scripts:/app/scripts:ro football-context-identity-tests-browser node scripts/demo/review-discovery.mjs
```

The first type/build pass identified a fixture projection missing its typed facts; that projection and test input types were corrected. The first integration pass exposed that restoring an archived competition deliberately does not make it public, so the isolated fixture explicitly republished it through the authorized hub service and the public query now checks all related hub eligibility. The first full demo run read the grid before the second page had committed. The harness now waits for the current-page and canonical markers. Both the targeted interaction rerun and full matrix subsequently passed.

The HTTPS run passed the workflow assignment and approved-edition publishing regression, origin and role denials, invitation/account lifecycle, media denial, and the reader matrix. The owner workspace timeout occurred while waiting for the authenticator setup key. It did not recur on the targeted rerun. The retry used the same application image and unchanged authentication code. The cause of the intermittent timeout was not confirmed.

## Local state and outstanding review

Main and demo retain separate databases, accounts, settings, jobs and protected object storage. Main remains at one staff account, eight roles, 52 permissions, 12 tracked migrations and 58 schema tables. Its public football entities, fixtures and memberships remain empty. The demo held 59 articles before and after, with 55 published and four nonpublic, 55 media records, five authors, eight competitions, 24 teams, three seasons, 16 fixtures, 36 memberships, ten active primaries and six featured placements. Public and nonpublic sample slugs and media boundaries were checked. Existing runtime app services were recreated against the same volumes and the same rebuilt image. Preservation checks cover counts and selected identities. Byte-level storage equality remains unverified.

Both app containers are healthy on the shared image `sha256:bb7cf27e914b2e249414f0aa92265b1c7922475baa837e4a7c19a0e3196dddae`. Their configured origins returned HTTP 200 for health, Teams and Pre-match Analysis. The isolated test stack was stopped, retaining its volumes. The main and demo stacks remain running.

Owner visual acceptance, physical-device, screen-reader and native browser zoom testing are open. The reference's richer marks and covers depend on future editorial asset availability. Dates come from existing kickoff timestamps, which cannot represent a date-only kickoff. The article model supports one active series membership per edition. A production-volume query benchmark, field Core Web Vitals and a complete WCAG audit remain outside the verified results for this checkpoint.

## Changed paths

- Shared public presentation in `src/app/(public)/{discovery-ui.tsx,discovery.css,directory.tsx,hub.tsx,stories.tsx,theme.tsx}` and route entry points under `leagues`, `competitions`, `teams`, and `match-analysis`.
- Bounded queries and URL contracts in `src/lib/football/discovery.ts`, `src/server/football/{discovery,published,visibility}.ts` and `src/server/editorial/{published,reading}.ts`.
- Tests and capture harness in `tests/unit/discovery.test.ts`, `tests/integration/football.test.ts`, `tests/e2e/football.spec.ts`, `tests/helpers/discovery-article.ts`, and `scripts/demo/review-discovery.mjs`.
- Documentation in this report, `PROGRESS.md`, `DECISIONS.md`, README and the affected project contracts.

## Manual review

1. Use [the populated demo](http://127.0.0.1:3001) and the route links above. Compare each family at desktop width and 390px. Switch light, dark and system mode, and use Tab and Escape in the shared menu.
2. Search for Harbour in Teams, choose Coastal League, apply, then select a season and apply again. Advance and return using paging, browser Back and Reset. Verify the logged-in admin is not required on these public views.
3. Open a populated section and the membership selector on Coastal League. Switch season and confirm About and analysis links still belong to the same hub. Follow a story from a hub and pre/post archive to check the `/articles/[slug]` address.
4. Open Match Analysis filters on a phone, apply a team and kickoff date, switch archive and use Back. Confirm an impossible date shows a useful empty view. Verify keyboard controls, scroll, Safari/mobile tap and native browser zoom in the device/browser setup you use.
5. The [main environment](http://localhost:3000) has its own database and intentionally empty public football dataset. The demo is the visual review environment.
