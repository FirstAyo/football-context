# Phase 06 — Football Entities & Content Placement

Date: 2026-12-16. Scope: the user's Phase 06 attachment and continuation. Final verification status is recorded in sections 19–24; previous reports remain historical evidence.

## 1. Executive summary

Implemented a modular football administration and publication-placement foundation in the existing Docker-hosted application. Leagues remain competitions, teams have historical season memberships, fixtures have independent stable IDs, and articles retain one canonical edition across discovery destinations. Article relationships are revisioned; live hub configuration and privileged curation are separate authorities. No public football pages or live partner integration were added. Stop at Phase 06.

## 2. Implemented functionality

- Competition/team CRUD with metadata, slug reservations, optional media, readiness/visibility and archive/restore/unused deletion.
- Season/edition management with exact participating-team lists, multiple competition memberships and one current edition per competition.
- Stable manual fixtures, UTC/IANA kickoff conversion, lifecycle, rescheduling and separately authorized verified membership exceptions.
- Independent supported sections, editable labels/descriptions/order, keyboard reordering and impact-confirmed disabling.
- Optional multiple article competition/team/fixture associations, per-hub confirmed sections, category suggestions/manual choices, editorial match type and placement requests.
- Read-only current/proposed/removed destination preview, primary About/pre-match curation, pending exact versions and ordered features.
- Environment-separated manually verified fixture aliases, explicit remapping/retirement and append-only history.
- Typed eligible server read contracts, granular permissions, host/CSRF/MFA/ownership checks and audit records.

## 3. Changed-file inventory

New domain files: `src/lib/football/contracts.ts`; `src/server/football/{schema,policy,seeds,entities,associations,publication,visibility,published,queries,curation}.ts`.

New interface files: `src/components/football/{types,pages,directory,detail,entity-form,sections,curation,aliases,placement-panel}.tsx` (the types file is `.ts`); `src/app/admin/football.css`; `src/app/admin/{competitions,teams,seasons,fixtures}/page.tsx` and each `[id]/page.tsx`; `src/app/admin/api/football/[...operation]/route.ts`.

Additive database/tool files: `drizzle/0009_glossy_abomination.sql`, `0010_football_policy.sql`, `meta/0009_snapshot.json`; `scripts/{seed-football.ts,generate-football-policy.ts,check-football-upgrade.mjs}`. Updated `drizzle.config.ts`, `drizzle/meta/_journal.json`, `scripts/migrate.ts`, `scripts/setup-browser.ts`, `scripts/test-integration.mjs`, `package.json`. Narrow generated-tooling exclusions in `.dockerignore` and `eslint.config.mjs` keep `.github/modernize/.runtime` outside app images and application lint; its hooks were not modified.

Existing integration points: `src/server/editorial/{articles,db,media,pages,publication,published,readiness,workflow-schema}.ts`; `src/server/identity/permissions.ts`; `src/lib/{admin-navigation.ts,editorial/content.ts}`; `src/components/admin/shell.tsx`; `src/components/editorial/{commands.ts,editor-screen.tsx,entity-selector.tsx,use-draft.ts}`; `src/app/admin/layout.tsx`.

Tests: new `tests/unit/football.test.ts`, `tests/integration/football.test.ts`, `tests/e2e/football.spec.ts`; updated `tests/unit/admin-navigation.test.ts`, `tests/integration/identity.test.ts` and `tests/e2e/identity.spec.ts` (shared-proxy authentication-window separation).

Documentation: root/server/admin AGENTS, README, ARCHITECTURE, DATA_MODEL, PRD, DESIGN_SYSTEM, INTEGRATION, SEO_QUALITY, DEPLOYMENT, ROADMAP, PROGRESS, DECISIONS and this report. Existing documentation/reports were preserved. Captures and private fixtures stay ignored; no credentials committed and no production credentials used.

## 4. Dependency changes

No dependencies, version pins or lockfile changed. Added only the `football:seed` npm script. Formatting used a disposable Docker invocation of pinned Prettier 3.10.2; it is not an application dependency. Existing Next.js/React/Drizzle/Better Auth/PostgreSQL stack remains. No Vercel/Supabase dependency introduced. Dependency audit found zero known vulnerabilities; this is not a security guarantee. Existing transitive esbuild-kit deprecation/install-script notices remain; no broad script approval was added.

## 5. Database schema and migrations

Two additive migrations, eleven applied migrations total, 57 tables (21 football tables). Migration 0009 records generated schema and indexes; 0010 adds grants and invariant triggers. Applied history was not rewritten. `generate-football-policy.ts` is the one-time authoring record and refuses to overwrite the authored migration.

Definitions: classification, section_definition, category_suggestion. Entities: hub, hub_slug, season, membership, fixture, hub_section. Working: article_hub, article_section, article_fixture. Retained reference guards: revision_hub, revision_fixture. Immutable edition indexes: publication_hub, publication_section, publication_fixture. Curation: primary, featured. Integration foundation: fixture_alias, alias_event. All names have the `football_` prefix.

Composite foreign keys enforce kinds, sections and competition/season relationships. Unique indexes reserve slugs, edition keys/current flags, target primary rows, feature positions and alias keys. Restrictive references prevent destructive cascades into article/history data. Only unused archived entities can be deleted; failure rolls back section/slug removal too. Runtime definitions are read-only; publication links and alias events are append-only.

## 6. Competition and season architecture

One `hub(kind=competition)` model supports seven competition classifications, including domestic leagues/cups/super cups, continental club and national-team formats, international national-team competitions and other. League reads filter that model. Names, short/alternative names, region/governing organization, original overview, description, media and SEO are editorial fields. Ready requires original overview text; visibility is separately explicit.

Seasons have competition, key/name, optional date range, lifecycle and current flag. One competition may have many editions; a historical edition cannot move competitions. Current selection updates the previous current edition transactionally and increments its version. Archived editions are not current; restore does not infer historical status or memberships.

## 7. Team and membership management

Team kind/classification distinguishes clubs/national teams and supports original profile/stadium/founding metadata. Membership's `(season_id, team_id)` key permits a team in several competition editions without conflating historical/current membership. Removing used strict-fixture membership is rejected by services and triggers. Existing membership changes require explicit confirmation. No inferred, imported or fabricated membership history.

## 8. Fixture management

Fixtures have independent UUID, competition/edition, distinct home/away teams, UTC kickoff plus entered IANA zone, optional venue/round and manually maintained status. Rescheduling updates the same UUID. Lifecycle: upcoming/live/completed/postponed/cancelled/archived, with explicit allowed transitions and restore. DST gaps reject and ambiguous local times require earlier/later selection. Kickoffs are bounded to 1900–2100.

Strict fixtures require both teams in the exact edition. An owner/administrator can authorize a verified exception with a meaningful explanation through a separate grant. An editor can retain unchanged verification while rescheduling; changing its relationships or explanation requires override authority again. No live scores, standings, statistics or provider synchronization.

## 9. Configurable competition and team sections

Competition defaults: Overview, About Competition, News, Match Analysis, Guides, History & Records, Transfer News, Injury Updates, Squad Analysis, Football Tactics. Teams have corresponding defaults except Guides, with About Team/Transfers labels. Stable keys remain independent of labels. Every supported section is submitted exactly once with position/description/enabled state; unsupported keys reject. Keyboard Up/Down controls provide reordering and a proposed navigation preview.

Disabling populated sections reports affected retained/working placement references and requires confirmation. Article bodies and relationships remain intact. Public reads suppress disabled destinations and restore them when re-enabled. Configuration changes to ready/visible hubs require placement-management authority.

## 10. Article associations and content placement

General articles need no football data. Select up to twenty competitions, twenty teams and twenty fixtures. Each hub has independent nonempty sections and manual/confirmed-suggestion mode. Match editorial types: general, match preview, pre-match analysis, post-match analysis, match report. Primary About requires About; primary-analysis requests require pre-match analysis. Invalid combinations reject on server. Article ownership/task checks remain; writers cannot modify others' drafts or curate hubs.

The editor preview shows category, competition/team sections, topics, series/chapter, fixtures, canonical URL, primary/featured requests, retained/current-effective placements, proposed destinations, removals and blockers/warnings. Hidden hubs/fixtures and disabled sections are distinguished from missing article readiness. Requests are intent; entity/fixture pages perform authorized curation. Preview never saves/approves/publishes or creates public routes.

## 11. Category-to-section suggestion rules

| Existing category | Suggested supported/enabled sections |
|---|---|
| Football News | News |
| Transfer News | Transfers/Transfer News, News |
| Match Analysis | Match Analysis |
| Injury Updates | Injury Updates, News |
| Squad Analysis | Squad Analysis |
| Football Explained | Guides, About (team: About) |
| Competition Guides | Guides (no team Guides) |
| Football Tactics | Football Tactics, Match Analysis |
| Football History & Records | History & Records |

Maintenance initialization maps seed slugs to retained category UUIDs. Suggestions require explicit confirmation and remain defaults, not classification restrictions. Changing category does not overwrite selected manual sections. No suitable enabled suggestion requires deliberate manual selection or association removal. Seeding is idempotent and preserves existing edits.

## 12. Published revision consistency

Working association tables are included in retained article snapshots and protected by revision reference guards. Approval freezes public relationship IDs/names/slugs/sections; publication inserts indexed associations and updates the existing public pointer atomically. Scheduled jobs activate their exact pinned approved edition, including associations. New working edits/restoration cannot change currently published placements. Unpublish/archive removes availability everywhere. Old editions without a football field remain compatible.

Live hub configuration filters discovery without mutating editions or duplicating article bodies. Hiding/archiving a hub/section removes discovery placement while the article can remain available by canonical read service. Restored hubs are private. Fixture eligibility also requires an active edition and ready/visible nonarchived competition/home/away hubs. Legacy clients omitting football preserve existing relationships; explicit empty arrays express removal in a new revision. Snapshot normalization preserves SEO-only edit permissions.

## 13. Primary and featured article selection

Unique primary rows prevent conflicting configured targets; reads return at most one effective eligible published article. About requires the associated enabled About section. Fixture primary requires the exact fixture and pre-match analysis; cancelled/archived fixtures cannot provide effective primaries. Replacements/removals require confirmation and version CAS. The common identity/publication advisory lock coordinates concurrent operations.

Draft preparation retains the current published candidate and pins pending article version/curator. Publication promotes only that exact version with valid relationships and still-authorized active verified MFA curator. A later revision cannot silently activate an older pending choice. Ineligible configured selections read as absent; configuration/history remains. Featured lists allow twenty associated articles with explicit order, replacements/removals and draft privacy. Combined listings deduplicate articles across sections/features. Article request flags alone never replace selections.

## 14. Fixture alias architecture

Unique `(namespace, external_id)` with active/retired state, independent fixture, verifier/explanation, timestamps, CAS and immutable history. Local uses `source:development`; isolated tests `source:test`; production/staging `source:production`. GreenBall360-prefixed IDs must be UUIDs. No live system is consulted. Namespace/key is immutable; retire/create a distinct key for a new identifier. Remapping requires same-match verification plus explicit confirmation. Retirement preserves history, including archived fixtures. Fixtures work without aliases. Phase 09 owns any future live lookup/partner adapter.

## 15. Published-content read services

Private server functions: `competitionDirectory`, `leagueDirectory`, `teamDirectory`, `competitionOverview`, `teamOverview`, `hubOverview`, `competitionSectionArticles`, `teamSectionArticles`, `hubArticles`, `featuredArticles`, `seasonInformation`, `fixtureArticles`, `primaryAbout`, `primaryPreMatchAnalysis`. Existing `publishedContent` reuses the same public projection/eligibility architecture. Pages are twenty items, bounded to 1–1000, with stable UUID tie-breaks and indexed EXISTS queries. Projection contains no actor IDs, association request flags or internal editorial state. One canonical article URL is retained. No anonymous football API or public hub page was introduced.

## 16. Permission and audit controls

Ten new grants, 52 total: `football.view`, `competitions.manage`, `teams.manage`, `seasons.manage`, `fixtures.manage`, `fixtures.override-membership`, `sections.manage`, `articles.associate`, `placements.manage`, `aliases.manage`. Owner/administrator receive management including exceptional verification; editorial management roles receive normal entity/section/curation/alias management; writing roles receive view/association, subject to article access. Custom roles remain explicit. Existing owner invariants/MFA/session revocation remain.

Mutations check host, administrative Origin, session, permissions and fresh transactional authority. Visible competition/fixture/season configuration additionally requires placement permission. API read/write limits use existing rate windows, payload caps 32 KiB/preview 512 KiB; selectors and relationships are bounded. Audit uses fixed event names and identifiers, not article bodies/credentials. Alias history retains deliberate verification text. Worker has required football reads/edition inserts/primary activation columns, without entity/feature/alias editing.

## 17. Administrative route inventory

Local `/admin/competitions`, `/admin/teams`, `/admin/seasons`, `/admin/fixtures`; each has `/[uuid]` detail. Article controls remain within `/admin/articles/[uuid]`. Host-mode production removes only the external `/admin` prefix through existing controlled routing; public host/internal-prefix bypasses remain denied.

Private `GET /admin/api/football`: `suggestions`, `section-options`, `curation/[id]`, `alias-history/[id]`, directories and detail resources. Private POST operations: `hub-save`, `season-save`, `fixture-save`, `entity-action`, `sections`, `primary`, `featured`, `alias`, `preview`. OPTIONS rejects. Responses are uncached; administrative documents retain noindex/security policy and separate layout without public scripts.

## 18. Exact commands executed

All application development/testing used Docker from the repository root. Private environment values were not printed. Typical PowerShell/Linux commands actually executed (bind-mounted iterations used the same commands):

```powershell
docker compose --profile tools run --rm -v ./scripts:/app/scripts -v ./.test-fixtures:/app/.test-fixtures identity-tools node scripts/check-football-upgrade.mjs --before
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./src:/app/src -v ./scripts:/app/scripts -v ./tests:/app/tests -v ./drizzle:/app/drizzle tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -e TEST_SUITE=football -v ./src:/app/src -v ./scripts:/app/scripts -v ./tests:/app/tests -v ./drizzle:/app/drizzle tools npm run test:integration
docker compose --profile tools build app worker identity-tools
docker compose --profile tools run --rm identity-tools sh -c 'npm run db:migrate && npm run football:seed && npm run football:seed'
docker compose --profile tools run --rm -v ./.test-fixtures:/app/.test-fixtures identity-tools node scripts/check-football-upgrade.mjs
docker compose --profile tools run --rm -v ./drizzle:/app/drizzle identity-tools npm run db:generate
docker compose --profile local up -d --wait app worker db storage mailpit
docker compose --profile tools run --rm identity-tools npm run test:smoke
docker compose --env-file .env.test -f compose.test.yaml --profile checks build app worker tools browser
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./src:/app/src -v ./scripts:/app/scripts -v ./package.json:/app/package.json tools sh -c 'npm run db:migrate && npm run editorial:seed && npm run football:seed'
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools sh -c 'npm run lint && npm run typecheck && npm test && npm run test:integration'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker run --rm -v "${PWD}/package.json:/app/package.json:ro" -v "${PWD}/package-lock.json:/app/package-lock.json:ro" -w /app node:24.24.0-bookworm-slim npm audit --package-lock-only --audit-level=low
docker compose config --quiet
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose --env-file .env.test -f compose.test.yaml config --quiet
```

Source formatting used `docker run --rm -v "${PWD}:/app" -w /app node:24.24.0-bookworm-slim npx --yes prettier@3.10.2 --write` followed by the changed source/test paths. Git status/diff used per-command `-c safe.directory` for this repository; no global Git configuration, commit or push. Additional final commands/results follow in section 19.


Final acceptance commands additionally executed:

```powershell
docker image tag football-context-app football-context-identity-tests-app
docker image tag football-context-worker football-context-identity-tests-worker
docker image tag football-context-identity-tools football-context-identity-tests-tools
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm -v ./tests:/app/tests browser
docker run --rm --shm-size=1g --network container:football-context-app-1 -v ./test-results:/app/test-results -v ./tests:/app/tests:ro -e TEST_BASE_URL=http://localhost:3000 -e TEST_ADMIN_URL=http://localhost:3000/admin football-context-identity-tests-browser npm run test:e2e -- --grep 'staff login'
docker compose --env-file .env.test -f compose.test.yaml stop worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node scripts/check-worker-runtime.mjs --stopped
docker compose --env-file .env.test -f compose.test.yaml restart storage
docker compose --env-file .env.test -f compose.test.yaml up -d --wait storage worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/check-storage-persistence.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node scripts/check-worker-runtime.mjs
docker compose --profile tools run --rm -v ./.test-fixtures:/app/.test-fixtures identity-tools node .test-fixtures/phase06-counts.mjs
```

The ignored counts script performs only a maintenance SELECT of aggregate counts; values were staff 1, roles 8, permissions 52, migrations 11, tables 57, categories 9, topics 10, football hubs/fixtures/memberships 0, classifications 9 and section definitions 19. Local image tagging reuses the exact production build, with independent runtime environments. Browser invitations were regenerated only between completed runs. A temporary diagnostic app used `-f .test-fixtures/compose.phase06-dev.yaml`; it was stopped and replaced by the base production app, and none of its failures count as acceptance passes.
## 19. Actual automated test results

Final-source verification results on 2026-12-16:

| Check | Actual outcome |
|---|---|
| ESLint | Passed, zero warnings/errors in maintained project code |
| Strict TypeScript | Passed, including generated route types and tests |
| Unit | 25 passed, 0 failed/skipped |
| Identity integration | 22 passed, 0 failed |
| Editorial/media integration | 15 passed, 0 failed |
| Workflow integration | 21 passed, 0 failed |
| Football integration | 18 passed, 0 failed |
| Integration total | 76 passed, including parent test records |
| Production Docker build | Passed; nonroot standalone app and restricted worker |
| Dependency audit | 0 known vulnerabilities |
| Migrations/drift | Eleven migrations; 57 tables; fresh/rerun migrations pass; no drift |
| Compose definitions | Local, development override and isolated definitions valid |
| Local smoke | HTTP page, noindex, real DB health, robots and protected admin entry pass |
| Data preservation | Original staff/editorial/revision/publication/media fingerprints unchanged |
| Storage/worker runtime | Private image hash survived restart; bucket creation denied; graceful worker stop recorded |
| Final complete HTTPS browser suite | 17 passed, 0 failed/skipped; 3.8 minutes |
| Actual localhost /admin login/reflow/axe | 6 passed, 0 failed; 6.7 seconds |

The final integration run uses fresh retained databases and real local PostgreSQL/S3/MFA. It includes invalid relationships, stale/concurrent choices, ownership/host/origin denials, immutable working/public isolation, exact scheduled activation, an actual worker process using only worker credentials, alias lifecycle/environment separation and restricted DB grants. No test/development persistent volume was removed.

## 20. Regression test results

All final identity, editorial/media and workflow integration regressions pass alongside the eighteen football records. These retain owner/MFA/cookie/session/host/role invariants, SEO-only permissions, revision restoration, sanitized uploads/private storage, immutable approval/publication, worker claims/fencing/retries/recovery and lossless delivery cursors.

Resolved findings: optional UI data typing; an audit test column mismatch; snapshot property ordering affecting SEO-only edits; an empty primary-selector null dereference; stale asynchronous selector results; compound season-label search; generic form checkbox width causing overflow; and an inline configuration link overlapping a checkbox target. Football controls now have explicit 24px targets and separate link spacing. The full football browser scenario passes real pending-primary/featured persistence, aliases, preview, mobile expanded editor and four hub appearances.

The added football login scenario exposed the real shared-proxy sign-in window in the adjacent identity test. Independent scenarios now observe the existing eleven-second window before authentication; no limiter was raised/reset. Generated host runtime hooks are excluded narrowly from app build/lint; hook files and project rules remain unchanged. Temporary HTTPS development-mode diagnostics were not used as acceptance evidence because of cold compilation/dev-origin restrictions. Production verification is authoritative. Initial failures remain recorded in PROGRESS; final complete browser outcome is in section 19.

## 21. Desktop and mobile screenshots

Actual isolated browser captures (ignored local artifacts, synthetic records only):

- [Competition desktop light](../test-results/football-1440-light.png)
- [Competition desktop dark](../test-results/football-1440-dark.png)
- [Competition mobile light](../test-results/football-320-light.png)
- [Competition mobile dark](../test-results/football-320-dark.png)
- [Expanded article placement at 320px](../test-results/football-placement-320.png)

Mobile light and desktop dark captures were visually reviewed. Reflow and axe cover 320/1440px hub layouts in both themes plus the expanded article placement panel at 320px. Checkbox dimensions, spacing, readable forms and keyboard section ordering were verified. Desktop membership lifecycle cells have an explicit minimum width, while mobile tables remain keyboard-scrollable. This is automated evidence and visual review, not a complete human screen-reader/zoom audit.

## 22. Local URLs and manual testing

The normal local stack uses your existing account and MFA. Default URLs: public foundation http://localhost:3000/; studio http://localhost:3000/admin; competitions http://localhost:3000/admin/competitions; teams http://localhost:3000/admin/teams; seasons http://localhost:3000/admin/seasons; fixtures http://localhost:3000/admin/fixtures; articles http://localhost:3000/admin/articles; captured mail http://localhost:8025. Ports/origins remain configurable. Test HTTPS hostnames are isolated inside Docker and are not normal browser URLs.

1. Sign in with the original account; verify prior articles/media/workflow screens still work. No password reset/bootstrap is required.
2. Create a competition and two teams using verified editorial information. Check name, classification, slug, overview/media/SEO; reload to confirm persistence. Duplicate slugs and stale edits must reject. Readiness requires original overview.
3. Create an edition for the competition; select both teams, dates/status/current flag. Check the team's season memberships. A team can also join another competition's edition without changing history.
4. Create a strict fixture in that exact edition with distinct teams and IANA kickoff zone. Reschedule and verify UUID/URL stays unchanged. Same-team or nonmember fixtures reject; DST ambiguous times need an explicit occurrence.
5. Edit section labels/descriptions/order with keyboard controls and save/reload. Disabling a populated section requires confirmation, retains associations and hides eligible discovery. Public hub links remain previews.
6. Create an article normally, then optionally expand Football associations & placement. Add several hubs, confirm suggested sections or choose manual sections independently, add relevant fixtures/types. Category changes must retain manual choices. General articles remain valid with no football data.
7. Open Preview destinations and review current/proposed/removed category/topic/series/entity/fixture destinations, canonical URL, request flags and blockers. Preview never publishes. Use existing readiness/review/publication workflows deliberately.
8. On a hub/fixture, select an appropriate article, review its saved version/private preview and explicitly confirm primary replacement. Preparing a draft preserves the old effective publication; only exact eligible publication can activate it. Order featured articles and save/reload.
9. Add a verified local alias using a `source:development` namespace (GreenBall360 source IDs must be UUIDs), verify same-match checkbox, remap only with confirmation, retire and inspect history. Nothing contacts a live service.
10. Test archive/restore. History remains; restored hubs are private. Referenced deletion rejects. Check writer read-only entity access/own-article association and denied entity/curation mutations. Review audit events. Test light/dark, narrow screens, Tab focus, selectors, dialogs and Up/Down controls.

Stop/start without deleting volumes: `docker compose stop`, then `docker compose --profile local up -d --wait app worker db storage mailpit`. Never use volume removal to test this upgrade.

## 23. Outstanding limitations and risks

No public article/hub/directory routes, provider sync/live scores, live GreenBall360 lookup, ads, reader accounts or deployment. Public contracts are internally exercised foundations, not a shipped public UX. No factual football seeds or asset downloads. Catalogue definitions/suggestion mappings are maintenance-initialized; UI supports per-entity labels/order/enabled state, not arbitrary executable section types.

Initial coordinated global transaction locking favors correctness; production contention/search scale requires measurement. Directory search is bounded escaped ILIKE, not a dedicated search index. Large historical lists are capped (detail season summary 100, memberships 200, fixture alias summary 50; alias history is paginated). Selected-name lookups resolve up to forty explicit IDs independently of the twenty-result search window and retain article ownership checks. Missing/restricted records use a retained-association fallback. Full human screen-reader/zoom/contrast review, representative public Lighthouse, load/backup/production proxy/TLS tests remain unverified later gates. Local shared-origin `/admin` cannot prove production cookie isolation; HTTPS isolated tests cover dedicated hosts. Production privileged MFA and security review remain mandatory.

## 24. Acceptance criteria and status

Implemented scope: entities/relations, sections, article placement/revision consistency, curation, alias foundation, public read contracts, granular security, Docker upgrade and documentation. Development preservation already verified: one original staff account, zero existing articles/authors/media, nine categories and ten topics preserved; no factual football records created. Earlier reports and instructions retained. Phase 06 implementation and required local automated checks are complete and ready for user review. Final results: 25 unit, 76 integration, 17 HTTPS browser and 6 localhost login cases pass; lint/types/build/audit/migration/Compose/smoke/preservation checks pass. No outstanding implementation blocker remains. Manual and production-readiness limits are listed in section 23. No deployment/push/data deletion/GreenBall360 access occurred.

## 25. Recommended next development phase

Phase 07 public platform, only after user review and a separate explicit instruction. It should consume these eligible server contracts for canonical articles and original hub summaries, enforce SEO/indexing/caching/accessibility quality, and retain the independent admin boundary. No Phase 07 implementation started here.
