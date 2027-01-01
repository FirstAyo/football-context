# Progress log

## Phase 04 — 2026-12-12 — implementation and verification

Authorized by the latest Editorial CMS & Media Library attachment. Read root/scoped instructions, specifications and prior reports, inspected Git and local health; preserved existing untracked repository work and volumes. No partner access, push, external deployment or Phase 05 work.

Changes: new `src/server/editorial`, `src/lib/editorial`, `src/components/editorial`, explicit editorial admin pages/API/CSS, additive 0005/0006 migrations/seeds/grants, existing navigation/shell/audit/request adapters, private Garage service/environment initializer, isolated test runners/fixtures/checks and relevant documentation. [PHASE_04_REPORT](PHASE_04_REPORT.md) contains the complete 26-part inventory, rationale, routes, manual steps and limitations. DECISIONS records schema/content/recovery/storage/permissions choices.

Final actual results:

- PASS `npm test` in Docker: **17 tests, 0 failures**, including actual editor-generated table JSON/caption validation.
- PASS `npm run test:integration` in isolated Docker: **22 identity + 15 editorial tests, 0 failures**, fresh separate retained databases; migration/seed reruns preserve edited seeds. Real verified MFA sessions, own/other/search/bulk/SEO/CAS/idempotency/revision/merge/hierarchy/series/byline/XSS/recovery/real S3/image types/dimensions/metadata/partial cleanup/reference/pagination/quota/oversized-request denials covered.
- PASS isolated storage restart then `scripts/check-storage-persistence.ts`: matching stored WebP hash, application bucket creation denied with 403.
- PASS Compose validation for local/test definitions without printing resolved secrets; dependency audit reports zero vulnerabilities.
- PASS strict TypeScript and ESLint on final source/tests; final production-style Docker build and packaged browser/tools builds passed.
- PASS final combined HTTPS Playwright: **15 tests, 0 failures, 2.0 minutes**; existing fourteen foundation/identity/workspace cases plus editorial writing/recovery/conflict/table server-read/reload/Markdown/tag-author keyboard selection/private preview/upload/public-host denial/themes/axe/reflow and settings-bounds checks. Local `/admin` login: **6 tests, 0 failures, 12.2 seconds**. Native owner CLI regression passed with no credential output.
- PASS schema generation: **25 tables, no schema changes**; final normal migration/seed reruns, real Docker HTTP/DB smoke and staff/setup preservation passed. Existing PostgreSQL cluster remains `7718207729437364267`. Local app/DB/Mailpit/storage are healthy on loopback/private networks. No test articles/authors were created in the normal database.
- PASS four desktop/mobile light/dark screenshots exist under `test-results/phase04-editor-*.png`; desktop light/mobile dark were visually inspected after the final run. Captions/lists persist and settings no longer clip controls. Automated accessibility and screenshot review are not full WCAG conformance.
- PASS normal local additive migration: seven applied migrations. Seed counts: nine categories, ten topics, zero articles and zero authors. `scripts/check-editorial-upgrade.ts --before` / after check verifies unchanged staff/setup fingerprints (one existing staff, eight roles), thirty permission definitions. Existing owner credentials untouched. Initial local seed npm alias was absent in the older tools image; executed the current seed script directly, then preservation check passed. Refresh tools image before relying on the new alias.
- Failures corrected: unapplied composite-FK/index ordering in 0005; new test fixture TypeScript union/adapter types; hook-return mutation replaced with hook-owned callback; browser selector mismatches/ambiguous cell; TipTap TableView hid captions and its `align` attribute failed strict validation, now covered by actual-editor unit and save/reload browser assertions. Unsupported formatting blocks save. Upload failures remain visible after list refresh, upload controls wait for hydration, theme assertions wait for the editor, and settings grid sizing prevents clipped controls. A compile-concurrent integration run exceeded unchanged 1.5-second DB bounds; a sequential rerun passed. Overlapping browser setup once replaced fixture invitations mid-suite; final packaged run used fixed fixtures sequentially and passed. No assertions/security rules/timeouts were weakened.

Phase 04 implementation and executed automated gates are complete, ready for user review. No known unresolved implementation/test failure. Production storage topology/backup recovery drill, load/penetration/broad browser-matrix testing and human screen-reader/real zoom verification remain unrun operational/manual gates. Public site remains the original empty foundation; editorial previews/media stay private/noindex. Isolated test services are stopped without deleting retained databases/volumes; local development services remain running. URLs/manual steps/exact commands and all 26 report items: [PHASE_04_REPORT](PHASE_04_REPORT.md). Recommended next step is Phase 04 review, then separately authorized Phase 05; do not start it automatically.

## Current status — 2026-12-12

Phase 04 editorial CMS/media implementation and automated verification are complete. See the Phase 04 record above and `PHASE_04_REPORT.md`. Phases 01–03 functionality, the existing local owner and persistent volumes are preserved. Earlier phase records/reports remain historical evidence. Phase 05 has not started; manual/operational launch gates remain.

The earlier post-Phase-01 administrative-domain request authorized specifications only. The subsequent explicit Phase 02 request supersedes that scope restriction and authorizes the identity implementation documented below. See the historical documentation update record for its original scope.

## Planning baseline — 2026-12-11 (historical)
Planning starter pack prepared. No application code, database, Docker images/containers, Git repo, domain, VPS or external integration has been created or tested by this pack. GreenBall360 untouched. Current phase: 01 Foundation, not started.

## Phase reporting template
- Phase / date / scope:
- Changes and key files:
- Decisions added:
- Commands and results (PASS / FAIL / NOT RUN with actual evidence):
- Local services/URLs and exact reproducible commands:
- Security, accessibility and known limitations:
- Blockers and action required from user:
- Acceptance criteria status:
- Recommended next phase (do not execute automatically):

## Phase 03 — Modern Administrative Dashboard (2026-12-12)

Scope: explicit Phase 03 user attachment. Read root/scoped instructions, specifications/reports, current identity services/guards/schema/routes and installed Next layout guidance; inspected Git status and confirmed healthy Docker services/HTTP smoke before code. Reused existing authorization and Better Auth rather than introducing a parallel model. No GreenBall360 access, later-phase module, production deployment, external account creation, commit, push or persistent-data deletion.

### Implementation and paths

- New private services: `src/server/admin/queries.ts`, `account.ts`; shared configuration `src/lib/admin-navigation.ts`. Server-projected real data with bounded GET search/filter/sort/20-row pagination, live guards, safe errors and read-time audit redaction. No public/shared private-data cache.
- New `src/components/admin/{primitives,preferences,shell,workspace,account-settings}.tsx` (preferences is `.ts`) and `src/app/admin/workspace.css`: responsive themed shell, compact desktop/groups/mobile drawer/breadcrumbs/profile/logout, reusable forms/tables/dialogs/feedback/states and complete identity-management screens.
- Updated `src/app/admin/[[...screen]]/page.tsx`/layout; new loading/error states, `/api/workspace` and `/api/account`; extended staff/auth adapters. Existing local `/admin` and clean HTTPS host routing retained. Public foundation unchanged.
- Extended identity `staff.ts`, `audit.ts`, `schema.ts`; new additive `0004_big_ink.sql`/snapshot/journal adds invitation revocation and role descriptions. Five migrations, still 14 identity tables. No editorial/media/football schema.
- New navigation unit and workspace browser tests; expanded existing integration/identity browser tests, isolated fixture setup and serialized Playwright configuration. Source formatted with disposable Prettier 3.10.2, no package/lockfile dependency addition; scoped admin AGENTS formatting preserves instructions.
- Updated README, DECISIONS, DESIGN_SYSTEM, ARCHITECTURE, DATA_MODEL, SEO_QUALITY and ROADMAP; created [PHASE_03_REPORT.md](PHASE_03_REPORT.md) with grouped inventory, architecture, 22 requested reporting areas, commands/screenshots/manual review/acceptance status. Historical reports preserved.

### Actual executed checks

| Command/check | Final actual result |
|---|---|
| Baseline `docker compose ps` and tools `npm run test:smoke` | PASS before changes |
| Tools `npm run lint` | PASS; max warnings 0 |
| Tools `npm run typecheck` | PASS; route generation + strict TS |
| Tools `npm test` | PASS; 12 tests, 0 failures, 0.52 s |
| Isolated tools `npm run test:integration` | PASS; 22 Node results (21 children plus parent), 0 failures, 8.12 s |
| Isolated tools `node tests/cli/owner.mjs` | PASS; actual hidden-stdin owner CLI creates one owner, refuses rerun, no submitted credential printed |
| Isolated HTTPS browser | PASS; 14 tests, 0 failures; final packaged-image run 1.1 minutes |
| Local `/admin` login browser (`--grep 'staff login'`) | PASS; 6 tests, 0 failures, 12.8 s; no real-owner credential use |
| `docker compose --profile tools build app identity-tools` and isolated app/tools/browser builds | PASS; optimized standalone Next build |
| `docker run --rm football-context-identity-tests-tools npm audit` | PASS; 0 vulnerabilities |
| Local/development override/isolated `docker compose ... config --quiet` | PASS |
| Final Drizzle `npm run db:generate` with migration bind mount | PASS; no schema changes/nothing to migrate |
| Local tools `npm run db:migrate`, `docker compose up -d --wait`, HTTP smoke | PASS; original owner/volume retained, local services healthy |
| Development persistence counts | PASS; cluster `7718207729437364267`, staff 1→1, roles 8→8, migrations 4→5 |

Exact reproducible command forms are in README and PHASE_03_REPORT. Initializers/provisioning from Phase 02 remain applicable; no local account fixture/bootstrap was run against the existing development database. All automated identity/browser accounts are isolated disposable data. No volume was removed.

Integration adds permission-bound reads, literal name/email search/role/status/sorting, 25-row fixture pagination (page 2 returns 5), safe SQL input, invitation rotation/revocation/replay, custom-role updates/deletion/escalation/protected denial/session invalidation, own-name strict allowlisting, safe own-session projection/revocation, stale recent-auth denial and audit metadata/date/event reads. Existing bootstrap/migration/runtime-privilege/MFA/recovery/reset/suspension/session/final-owner-concurrency/rate-limit cases remain passing.

Final session review: personal session revocation and password changes now retire pending MFA challenges as well, matching the existing administrative/reset policy. Integration asserts no pending user challenge survives personal revocation. The final standalone build, lint/typecheck, 12 unit, 22 integration and 14 HTTPS browser results above include this change. Local app was recreated with that final image, then HTTP smoke, unchanged DB counts and UID 1000 were confirmed.

Browser retains four public Phase 01 and eight Phase 02 auth/boundary/lifecycle tests. New workspace tests verify writer versus owner navigation/data/direct API/URL denial, real overview, 320/768/1440 light/dark/axe/no overflow, skip-link focus, persisted sidebar, mobile drawer Escape/focus return, invitation Mailpit rotation/revoke, custom-role creation, staff role/suspend/reactivate/filter, profile persistence, MFA code regeneration, password change/relogin and audit visibility. No external browser request in owner workflow. Zero axe violations in tested variants; not full WCAG conformance.

Resolved failures: initial lint rejected JSX within try/catch and an unused import; corrected without relaxing rules. Mobile drawer initially failed trigger focus restoration; fixed in the reusable dialog and rerun. Shared-IP browser suites hit the real login throttle; serialized suites and a deliberate auth-window wait fix test traffic without weakening limits. One packaging verification run was interrupted to ensure final-image selection and repeated successfully; no interrupted run is claimed passed. Playwright's default output cleanup removed retained screenshots during a filtered local run; runner output is now isolated under `test-results/artifacts`, and the HTTPS suite was rerun to regenerate screenshots. Final runs have no known failing automated check.

### Services, evidence and remaining work

Local app/DB/Mailpit remain healthy at public `http://localhost:3000`, login `/admin/login`, overview `/admin`, staff `/admin/staff`, invitations `/admin/invitations`, roles `/admin/roles`, audit `/admin/audit`, account `/admin/account`; Mailpit `http://localhost:8025`. Use the existing owner and MFA. No new/default owner was created or existing local identity modified by tests. Migration only adds the two documented fields/descriptions.

Ignored real screenshots: `test-results/dashboard-{320,768,1440}-{light,dark}.png`, `staff-directory-desktop.png` and earlier authentication/public captures regenerated by regressions. Captures use disposable test profiles and exclude intentional secret/recovery-code displays. Desktop and mobile overview captures were visually inspected.

NOT RUN: human screen-reader, actual browser 200%/400% zoom/full WCAG, Lighthouse/load/penetration/broad browser matrix; real production SMTP/VPS/DNS/TLS, backup restore/key rotation/emergency owner recovery. No production-readiness or conformance claim. Role catalog/session/page bounds, unavailable verified-email change/authenticator replacement workflows, delivery-after-commit behavior and operational retention/tuning are documented in the report.

Acceptance: Phase 03 implementation/automated gates complete; human/operational review remains explicit. Recommended next phase is Phase 04 after user review and separate authorization. No Phase 04 implementation begun. Isolated test services are stopped after checks with all volumes/test DBs retained.

## Phase 02 — Identity & Database implementation

Scope: explicit Phase 02 request supplied in the user's attachment, following acceptance of Phase 01. Reviewed the existing implementation, root/scoped instructions, all specifications, administrative-origin requirements and Docker health before changes. Preserved existing documentation/instructions and the PostgreSQL volume. No GreenBall360 access, external service accounts, deployment, commit or push. Phase 03 is not started.

### Changed paths and decisions

- Added the identity-only Drizzle schema, four additive migrations/snapshots/journal, migration checksums and explicit restricted-runtime grants. Separate local provision/migration tools; no application bootstrap/migration credentials.
- Added Better Auth, Drizzle adapter/ORM/Kit, Zod, Nodemailer and Lucide with exact versions/lockfile. Narrow esbuild tooling override resolves reported advisories; final audit has zero findings. See DECISIONS and PHASE_02_REPORT for exact versions and rationale.
- Added `src/server/identity/` services: library auth/email/MFA, live session/role guards, atomic invitations/owner bootstrap, role/suspension/revocation/custom-role commands, sanitized audit and database-backed limiting. Added `src/lib/identity-config.ts`, `src/server/host-policy.ts` and `src/proxy.ts` for explicit origin/host/CSRF boundaries.
- Added minimal staff screens, protected entry and private API adapters under `src/app/admin/`; reusable UI in `src/components/identity/`. Split public/admin metadata into independent layouts, keeping only common document/font/icon/skip-link concerns in the root. No public marketing providers in the admin ancestor.
- Updated shared DB/build/logging configuration, Compose and Docker browser image; added Mailpit capture/persistence and `compose.test.yaml` with isolated DB/Mailpit/Caddy/CA/browser. Added initializers, migrations/CLI wrappers and test fixture tooling in `scripts/`.
- Added hostname unit, lifecycle integration, real owner CLI and HTTPS/browser/axe tests. Public regressions retained; `/admin` now verifies the deliberately implemented authentication boundary rather than the old absence assertion.
- Updated README, AGENTS, architecture/data/deployment/security/product/roadmap/decision documentation. Complete grouped file inventory, architecture, commands, manual checks and acceptance matrix: [PHASE_02_REPORT.md](PHASE_02_REPORT.md).

### Actual commands and final results

All application/dependency/build/test execution used Docker. Exact setup and test sequences, including PowerShell/Linux alternatives, are in README and the report. Final executed checks:

| Command/check | Actual result |
|---|---|
| `docker compose config --quiet` | PASS |
| `docker compose -f compose.yaml -f compose.dev.yaml config --quiet` | PASS |
| `docker compose --env-file .env.test -f compose.test.yaml config --quiet` | PASS |
| `docker compose --profile tools build app identity-tools` and isolated `build tools app browser` | PASS; production Next standalone compilation/typecheck, images built |
| Isolated tools `npm run lint` | PASS; zero warnings |
| Isolated tools `npm run typecheck` | PASS; route types and strict TypeScript |
| Isolated tools `npm test` | PASS; 10 tests, 0 failures, final 325 ms |
| Isolated tools `npm run test:integration` | PASS; 17 Node results (16 child cases plus parent), 0 failures, final 6.83 s |
| Isolated tools `node tests/cli/owner.mjs` | PASS; actual stdin CLI created one owner, refused rerun, printed no submitted password |
| Isolated browser `npm run test:e2e` | PASS; 12 tests, 0 failures, final 27.8 s after public/admin layout split |
| Local shared-app-network browser `--grep 'staff login'` | PASS; 6 tests, 0 failures, 18.7 s |
| `docker compose --profile tools run --rm identity-tools npm run test:smoke` | PASS; HTTP/public empty state/noindex/robots/health/route denial |
| `docker run --rm football-context-identity-tools npm audit` | PASS; 0 vulnerabilities |
| `docker compose ps`, UID check | PASS; local app/DB/Mailpit healthy, app UID 1000; only loopback ports 3000/8025 published |
| Real project DB stop/request/restore | PASS; safe HTTP 503 in 1.51 s, then healthy; cluster identifier unchanged |
| DB persistence/migrations | PASS; original cluster `7718207729437364267`, four migrations, eight roles, zero dev staff |
| Mailpit SMTP capture/restart/dashboard | PASS; labeled credential-free smoke email retained after restart; no external delivery |

Integration verifies clean migrations and reruns, runtime SQL denial, transactional owner bootstrap, invalid/unverified login, invitation expiry/replay, MFA/session-proof/recovery-code replay boundaries, RBAC/escalation, concurrent final-owner protection, suspension, session expiration/revocation, atomic throttling, reset expiry/reuse and audit secret absence. HTTPS browser tests verify host/origin/API/signup denial plus real invitation/verification/login/MFA/profile/logout/recovery and secure host-only cookie isolation. Public Phase 01 unit/browser/HTTP regressions pass; automated axe detects zero violations on tested public/login variants. This does not establish full WCAG conformance.

Resolved iterations: adapter UUID generator assumption, TypeScript environment typing, CLI ESM/export wiring, UTF-8 journal BOM, framework-injected forwarding headers, invalid-MFA status expectation, Playwright option scope and ambiguous password locator. All were corrected and relevant checks rerun. An audit on the intentionally private Docker network failed DNS; the final disposable default-network audit passed. No security check was disabled to obtain a pass. No known failing automated check remains.

### Services, operator action and remaining checks

Local app/DB/Mailpit remain running: public `http://localhost:3000`, login `http://localhost:3000/admin/login`, protected entry `http://localhost:3000/admin`, readiness `http://localhost:3000/api/health`, Mailpit `http://localhost:8025`. The isolated test project is stopped, with volumes/test DBs retained. No persistent data deleted.

No default/local owner was created. Operator action: run `.\scripts\owner.ps1` after migrations, enter local credentials privately, follow Mailpit verification, enroll an authenticator and save recovery codes privately. Hidden stdin owner creation is verified separately on an isolated test DB. Exact alternative Docker CLI and staff invitation commands are in README/report.

Safe real-browser screenshots are in ignored `test-results/`: login at 320/768/1440 in light/dark, invitation, MFA before revealing keys, dummy profile entry and public foundation. No secret-bearing MFA screen is intentionally captured; auth failure traces/screenshots are disabled.

NOT RUN / later gates: human screen-reader/200%–400% zoom/full accessibility review, Lighthouse/load/penetration/broad browser matrix, real production SMTP, VPS/DNS/TLS deployment, backup restore, auth-key rotation and emergency recovery drills. Rate-limit/audit retention and operational tuning remain launch work. Local HTTPS tests do not claim production deployment readiness. See report for risk detail.

Acceptance: requested Phase 02 implementation and automated gates complete; operator owner creation and human/production operational checks explicitly outstanding. Recommended next phase: Phase 03 after review and a separate explicit task. Do not proceed automatically.

## Phase 01 implementation — 2026-12-11

Scope: local foundation only. Manually scaffolded in the existing nonempty repository; read all project docs, START_HERE, Phase 01 prompt and six root/scoped AGENTS.md files before code changes. Original guidance and product requirements preserved. No GreenBall360 project access, copying, integration, deployment, push or commit. No phases beyond 01 implemented.

### Changed paths

- Toolchain: `package.json`, `package-lock.json`, `tsconfig.json`, `next-env.d.ts`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`.
- Containers/config: `Dockerfile`, `Dockerfile.test`, `compose.yaml`, `compose.dev.yaml`, `.dockerignore`, `.gitignore`, `.env.example`, `docker/db/init.sql`, `scripts/init-env.ps1`, `scripts/init-env.mjs`. Generated `.env` is local and ignored; values are not recorded here.
- Public foundation: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/(public)/page.tsx`, `src/app/not-found.tsx`, `src/app/robots.ts`, `src/components/brand.tsx`, `src/lib/site-config.ts`, `public/icon.svg`.
- Health: `src/app/api/health/route.ts`, `src/server/database.ts`, `src/server/health.ts`.
- Verification: `tests/unit/health.test.ts`, `tests/unit/site-config.test.ts`, `tests/e2e/foundation.spec.ts`, `playwright.config.ts`, `scripts/smoke.mjs`.
- Documentation: new `README.md`; appended implementation decisions/results in `docs/DECISIONS.md` and this file. All AGENTS.md files remain in their original locations.

### Versions and decisions

Exact versions/digests and rationale are in DECISIONS. Main stack: Node 24.24.0 LTS, Next 16.5.1, React 19.3.1, TypeScript 5.9.3, Tailwind 4.3.5, PostgreSQL 18.7, pg 8.23.1, ESLint 10.17.0. Local fonts are Inter/Space Grotesk 5.3.1. npm lockfile generated using Linux Node Docker image (npm 11.21.3). No hosted runtime dependency; minimal pg connection instead of premature domain schema/auth packages. A restricted app DB role is separate from bootstrap. Standalone runtime uses non-root node; development bind mounts use the image default user. Only app/db are long-running services. Local noindex remains unconditional.

### Commands and observed results

Commands below are scoped to this repository. Full reproducible Windows/Linux setup and browser commands are in README. Commands requiring engine access used the authorized Docker permission boundary.

| Check / command | Observed result |
|---|---|
| `git status --short` initially | FAIL: dubious ownership due to different host/execution account SIDs. Resolved inspection with command-scoped `git -c safe.directory=<this repository> ...`; independent root verified and all starter files initially untracked. No global config changed. |
| `docker version`, `docker info`, Compose | Initial sandbox engine/config access denied. Authorized engine execution PASS: Docker Desktop 4.102.0, Engine 29.10.1, Linux amd64, Compose 5.8.1. |
| `docker run --rm hello-world` | PASS, official success message. Only the disposable requested smoke container used. |
| Registry version/peer queries and pinned image pulls | PASS. Latest TypeScript rejected as incompatible; compatible 5.9.3 selected. ESLint preset peer incompatibilities resolved with compatible direct plugins (see DECISIONS). |
| `npm install --package-lock-only --ignore-scripts` in Node container | PASS, final dependency graph audited 228 packages with zero reported vulnerabilities at that time. Final `npm ci` completed without peer overrides. |
| `.\scripts\init-env.ps1` | PASS, local random passwords generated without output. Re-running preserved `.env` byte-for-byte (SHA256 equality checked without printing hash/content). |
| `docker compose config --quiet` and combined development config | PASS. `docker compose --env-file .env.example config --quiet` failed as expected for blank passwords; no resolved secret output. |
| Initial production build / `docker compose build app` | PASS, optimized Next.js compilation, TypeScript and standalone image. Routes limited to `/`, framework 404, `/api/health`, `/robots.txt`. Final formatted-source build status is recorded below. |
| Lint | Initial FAIL: two home anchors must use framework Link. Fixed both; rerun PASS with zero warnings. No rule disabled. |
| `docker run --rm football-context-checks:local npm run typecheck` | PASS: route types generated, strict TypeScript exits 0. Also passed using the documented development Compose run. |
| `docker run --rm football-context-checks:local npm test` | PASS: 5 tests, 0 failures/skips. Healthy dependency, rejected/timeout DB errors without leakage, configurable brand/origin and invalid config rejection. |
| `docker run --rm --network football-context_private football-context-checks:local npm run test:smoke` | PASS: HTTP 200, meaningful empty state, skip link, metadata/header noindex, real DB health 200, robots disallow, absent `/admin`, `/latest` and unknown route return 404. |
| Production startup / `docker compose up -d --wait` | PASS: app/db healthy. Initial internal-only network prevented host publication despite container health; additional app-only web bridge fixed it. Host HTTP then 200; DB stays internal with no published port. |
| Real outage: `docker compose stop db`, host health request, `docker compose start db`, `docker compose up -d --wait` | PASS: HTTP **503 in 1.515 seconds**, JSON only `status: unhealthy`, `database: unavailable`. Restoration to healthy verified. Only this project's DB stopped. |
| Persistence: `SELECT system_identifier FROM pg_control_system()` before/after DB stop/start | PASS: same cluster identifier before/after. Named volume preserved; no tables/schema created for this check, no volume deletion. |
| App role catalog check | PASS: `rolsuper`, `rolcreaterole`, `rolcreatedb`, `rolreplication` all false for the app role. A read of privileged `pg_authid` was denied with SQLSTATE 42501. The first inline Node command had a PowerShell quoting syntax error; executing the unchanged check through stdin passed. |
| `docker compose -f compose.yaml -f compose.dev.yaml up -d --build --wait` | PASS: development app/db healthy, Windows bind mounts and named dependency/build volumes work. Temporary page text edit appeared over HTTP without rebuilding; original file restored in `finally`. |
| `git ... check-ignore .env` | PASS: `.env` ignored. No secret file staged/tracked; no commit made. |

### Verification retries and limits

- One verification image install failed with npm `ECONNRESET`; retry with the corrected compatible dependency graph succeeded. No forced peer install or weakened check used.
- First Playwright base image download failed with unexpected EOF / `lookup mcr.microsoft.com: no such host`; retry succeeded. First browser run failed all four tests before rendering (`ERR_SSL_PROTOCOL_ERROR`) because Chromium upgraded bare hostname `app` to HTTPS. Added a private `foundation.test` network alias and reran successfully; no security flags or assertions disabled. Browser base bundled Node 26, so the final test image copies the pinned app Node 24 binary to satisfy project engine requirements.
- Automated checks do not certify WCAG 2.2 AA. Human screen-reader, 200%/400% zoom and broader manual accessibility checks remain. No Lighthouse run or 95+ score claimed; representative articles/ad-free editorial pages do not exist yet.
- Single light appearance is intentional for this minimal phase; no nonfunctional theme/menu/search controls. No article structured data or published sitemap for an empty foundation. Runtime header hardening is present, while production TLS/CSP/secrets/backups and migration/runtime grants require later phases.

### Local services and review

Default application: **http://localhost:3000**. Health: **http://localhost:3000/api/health**. Robots: **http://localhost:3000/robots.txt**. PostgreSQL: internal `db:5432`, no host URL/port. Persistent volume and networks are project-prefixed (`football-context_*` by default); brand/origin/port/project name configurable. Do not reuse production data or secrets.

Manual instructions: follow README setup; open the foundation, purpose anchor, keyboard skip link and 404 return link; inspect desktop/mobile and zoom/reduced-motion; check health and optionally the documented safe local outage procedure. `docker compose stop` preserves data. Rebuild with `docker compose up -d --build --wait`; use development override flags for hot reload. No destructive reset required or authorized.

Recommended next phase after user review: **02 Identity & database** (Drizzle migrations, Better Auth, secure owner bootstrap and permission/audit foundations). Not started and not automatically authorized by this report.

### Final verification and acceptance

- **PASS** final formatted-source production build: `docker compose up -d --build --wait`; Next.js compilation and TypeScript complete; standalone runtime healthy. Runtime `id` confirms uid/gid 1000 (`node`). `docker compose port app 3000` returns `127.0.0.1:3000`; DB has no published port.
- **PASS** final lint, strict typecheck and unit suite in disposable Node 24 verification containers: zero lint warnings/errors; route generation/typecheck exit 0; **5 tests passed, 0 failed/skipped**.
- **PASS** final production HTTP smoke suite: honest server-rendered page, local noindex, health 200, robots, absent admin/routes. Host HEAD is 200 and confirms nosniff, frame denial, referrer/permissions policies and noindex headers. App environment does not contain the bootstrap password.
- **PASS** Playwright/axe against production container: **4 tests passed**, including 320/768/1440px reflow with no horizontal overflow, keyboard skip link/focus, working purpose anchor and 404 return navigation. No detected axe WCAG A/AA violations or external browser requests. No retries/skipped checks configured. Review captures refreshed from the initial page position after navigation tests to avoid a full-page screenshot artifact with the offscreen fixed skip link.
- Screenshots retained locally under ignored `test-results/foundation-320.png`, `foundation-768.png`, `foundation-1440.png`; mobile/desktop reviewed visually. Browser check image is disposable and not a long-running service.
- **PASS** independence/scope: six AGENTS.md files preserved; `.env` ignored; no production credentials/data, host service alterations, GreenBall360 access, Git commit/push or deployment. No Vercel/Supabase hosting dependency introduced.
- **PASS** persisted project-local PostgreSQL, restricted runtime role, real bounded healthy/unhealthy behavior, safe normal stop/start, Docker-only setup and verified development hot reload.
- **NOT RUN** human screen-reader assessment, manual browser zoom at 200%/400%, full WCAG audit, Lighthouse/performance benchmarking and future production hardening/backup tests. These are limits, not claimed passes. Browser automated checks cover foundation screen only.
- **Outstanding implementation blockers:** none after retries/fixes. npm emits an esbuild install-script review notice; no broad script autoapproval was added, and the actual build/unit/browser checks pass. Dependency audit reported zero findings at install time; this is not a security guarantee.
- **Acceptance:** Phase 01 functional deliverables and required automated local checks satisfied. Manual user review remains. Current local URLs and stop/rebuild/manual test instructions are above and in README. Stop here; do not auto-advance to Phase 02.

## Post-Phase-01 administrative domain specification — 2026-12-11

Scope: user-requested documentation/instruction update only, before Phase 02. No code, runtime/environment configuration, dependencies, database schema, proxy, deployment, authentication or admin feature implemented. No service restarted/stopped, no external service changed, and GreenBall360 not accessed. Existing local URLs and Phase 01 evidence above remain valid.

### Changed documentation/instructions

- `AGENTS.md`: binding administrative-origin/security rules, local path behavior, future module separation and phase restrictions; existing framework-generated guidance preserved.
- `docs/ARCHITECTURE.md`: planned origin/environment/mode contract, clean external-to-internal route table, independent layouts, trusted proxy/application boundary, host-only cookies, local isolation caveat and future independent deployment implications. Clarifies future administrative API/auth ownership under the admin route namespace before any such routes exist.
- `docs/DEPLOYMENT.md`: future Nginx/Caddy virtual hosts, private upstreams, trusted forwarding, per-host caching/CSP/headers/rate limits, TLS/cookie tests and local Docker compatibility. No proxy chosen or provisioned.
- `docs/SEO_QUALITY.md`: host/session/role/CSRF/MFA/noindex policies and automated coverage allocated to Phases 02, 03, feature phases and readiness/deployment. Explicit wrong-host/internal-path/framework/forwarding bypass cases; same-site sibling CSRF and custom auth-service callers covered.
- `docs/PRD.md`, `docs/DESIGN_SYSTEM.md`: user-confirmed admin origin/clean URLs, local `/admin`, independent layouts and no public advertising/marketing in administrative documents.
- `docs/DATA_MODEL.md`, `docs/INTEGRATION.md`: staff identity/MFA versus public profiles, server configuration trust boundaries, and separation of admin integration management from public partner read APIs; no new executable schema or contract implementation.
- `docs/ROADMAP.md`: assigns routing/auth/cookie/MFA foundations and denial tests to Phase 02, accessible workflows/layout checks to Phase 03, mandatory privileged production MFA and proxy/policy checks to later gates. No phase automatically started.
- `docs/DECISIONS.md`: user-confirmed requirement plus dated rationale and explicit supersession of earlier provisional origin/auth-route assumptions; preserves Phase 01 implementation history.
- `src/app/admin/AGENTS.md`, `src/app/(public)/AGENTS.md`, `src/server/AGENTS.md`, `tests/AGENTS.md`: scoped host/auth/cookie/script/testing obligations. These are instruction files, not executable changes.
- `README.md`: distinguishes the future admin specification from current Phase 01 runtime and confirms `/admin` remains 404. This file records the actual update/results.

### Architectural implications and outstanding decisions

- Retain one modular application initially; isolate public reads/layout/scripts from admin commands/auth/layout, with thin route adapters and explicit URL/policy helpers. Later separate images/upstreams can reuse domain services, but will still need deliberate packaging, credentials, migrations ownership and cache/release coordination. No separate database or microservice is implied now.
- Planned `ADMIN_ORIGIN`, `DEPLOYMENT_ENV` and `ADMIN_ROUTING_MODE` accompany existing `PUBLIC_ORIGIN`; they are not runtime-supported settings until authorized implementation adds validation/configuration. Production/staging use distinct admin HTTPS hosts; explicit local path mode preserves Docker production-style testing without equating `NODE_ENV` with deployment exposure.
- Local same-origin `/admin` cannot provide production cookie/script isolation; ports and cookie paths are not security boundaries. Separate-origin HTTPS tests must verify host-only production cookies. SameSite alone does not protect against the public sibling origin; explicit origin/CSRF checks remain required.
- Exact Better Auth version/options, per-surface CSP/rate-limit values, MFA recovery policy and reverse proxy choice must be verified/recorded in their implementation phases. Rechecked official Better Auth security, cookie, options and MFA guidance plus HTTP cookie semantics; references are linked in SEO_QUALITY/DECISIONS. No auth package installed.

### Actual verification

- **PASS:** `git -c safe.directory=<this repository> status --short` inspected before/after. Repository still contains the existing untracked foundation/starter files; nothing committed or pushed.
- **PASS:** SHA256 comparison of **32** implementation/configuration files captured before editing, including source/tests/scripts/public assets, dependencies/lockfile, Docker/Compose, environment example and framework/test configs. All unchanged. Hashes stored temporarily outside the repository; no secret file contents read or printed for this check.
- **PASS:** fresh host HTTP smoke: `/` returns 200 with the original empty-state text and noindex header; `/api/health` returns 200 with healthy database status; `/admin` returns 404.
- **PASS:** reviewed documentation headings/cross-references, origin names, external/internal path mapping and distinction between future requirements and implemented Phase 01 behavior. Original instructions and historical phase results retained.
- Initial PowerShell smoke wrapper hit the reserved case-insensitive HOME variable; corrected to task-specific response variables and reran with terminating error handling. No system variable or runtime configuration changed.
- **NOT RUN:** lint/unit/typecheck/build/Playwright/Docker rebuild for this documentation-only task; executable files/configuration are unchanged. Earlier Phase 01 results are historical evidence, not claimed reruns. New host/auth/MFA/proxy tests are specified for the implementation phases and are not claimed to exist or pass now.
- **Blockers:** none for this documentation task. Production admin functionality remains intentionally unimplemented. Next step is user review; Phase 02 requires a separate explicit instruction.

## Phase 05 implementation — 2026-12-13

Authorized by latest Phase 05 attachment and follow-up to continue/complete. Reviewed project instructions, relevant docs/reports and existing editorial/auth/media/layout implementation; baseline Docker HTTP smoke passed. Existing untracked project tree preserved. No GreenBall360 access, push, deployment, volume deletion or Phase 06 work.

Implemented additive approval/publication/workflow/job/task/notification/heartbeat/delivery schema and migrations 0007/0008; shared server state machine, immutable editions/read contracts, readiness, exact revision review and permissions; publishing/assignment/list/dashboard/calendar/notification UI; private restricted worker and additive env/provisioning; unit/integration/HTTP/Playwright coverage. Changed paths and commands are in PHASE_05_REPORT sections 3/20. Updated README, architecture/data/product/design/security/deployment/roadmap/decision specifications; preserved all earlier reports/instructions.

Executed: 22 unit passes; 22 identity, 15 editorial, 19 workflow integration passes, including actual restricted worker process, claims/recovery/fencing/retries, snapshot isolation and denial paths. Strict types/lint and production build pass; dependency audit 0; drift none (36 tables); Compose all valid; real local HTTP smoke pass. Development preservation passes original staff/setup fingerprints, 0 articles/authors, 9 categories/10 topics, 42 permissions/9 migrations. Normal Docker app/db/storage/mailpit/worker healthy after migration. No secret values printed.

First HTTPS browser run: 11 pass/5 fail (delayed upload error, rejected-auth response reset, two scenario timeouts, workflow MFA redirect timing). Fixed immediate upload failure feedback; storage requests now explicitly throw on timeout. Final-source build/check/browser reconciliation remains in progress and will be appended here. No production security/query timeouts or denied assertions weakened. Manual screen-reader, production capacity/backup/proxy/VPS tests remain unrun launch gates. Phase 06 remains unstarted.

### Phase 05 verification continuation — 2026-12-15

Docker Desktop was stopped at continuation and was started for authorized local testing; no volume reset. Automatic approval had previously hit a service usage limit; continuation approval and Docker calls now succeed. Final backend regression after added permanent-failure and lossless delivery-cursor coverage: identity 22/22, CMS 15/15, workflow 21/21. Full HTTPS browser regression passed 16/16 (2.7 minutes), including new publication/review/assignment/calendar/notification flow; all required theme captures generated. Final-source calendar/mobile refinements are being rechecked in the last production image.

Worker SIGTERM shutdown persisted a stopping heartbeat, restart produced a fresh heartbeat, and container health passed. Real stdin owner CLI passed one-owner/rerun-denial/no-secret-output checks. Storage hash survived restart and app key bucket creation was denied. Earlier browser failures were resolved without weakening runtime auth/query controls: immediate upload error feedback, proper calendar role selector and real shared-IP auth-window spacing; heavy infrastructure operations are kept outside browser runs. A new negative fixture initially tried suspending the final owner; the DB correctly refused, and the test now suspends a separate administrator. Punctuation encoding in changed UI files was corrected using explicit UTF-8. No Phase 06, public article page or GreenBall360 work occurred.

### Phase 05 final acceptance evidence — 2026-12-15

**Implementation and required local automated checks complete; ready for user review.** Final source: strict TypeScript, ESLint, 22 unit tests pass. Fresh retained isolated databases: identity 22/22, editorial/media 15/15, workflow 21/21 pass (58 total including parent test records). Final packaged HTTPS Playwright: 16/16 pass, 2.6 minutes. Separate localhost `/admin` login/reflow/axe: 6/6 pass, 6.1 seconds. All production-style app/worker/tools/browser images build; current dependency audit reports zero vulnerabilities; three Compose definitions validate; final Drizzle generation reports 36 tables with no drift. Migrations/reruns/checksums pass, nine migrations applied. No unresolved automated or implementation failure remains.

Final private image hash survived a storage restart performed after all suites finished; bucket creation is still denied to app credentials. Real owner CLI, worker graceful stop/restart/fresh heartbeat, normal HTTP/DB smoke and existing staff/setup fingerprint checks pass. Development still has the original one staff account/eight roles, zero articles/authors, nine categories/ten topics and 42 permissions. No real owner sign-in/reset or development demo content was used. All four calendar desktop/mobile light/dark screenshots were regenerated by the final suite; final desktop dark/mobile light visually inspected, other theme captures available. Responsive filters remain readable and status filtering is real.

`docs/PHASE_05_REPORT.md` now contains all 28 required sections, actual results, transition/permission model, created/modified paths, exact Docker commands, screenshots, URLs, manual tests and limitations. README and architecture/data/product/design/security/deployment/roadmap/decisions reflect Phase 05. Final normal Docker app, worker, DB, storage and Mailpit are healthy at localhost:3000 and localhost:8025. Isolated test services stopped with `docker compose --env-file .env.test -f compose.test.yaml stop`; all test/development volumes retained. No push, deployment, GreenBall360 access or Phase 06 implementation. Next: user acceptance, then separately authorized Phase 06. Manual screen-reader, production capacity/proxy/backup review and public presentation remain later-phase gates.

## Phase 06 implementation — 2026-12-16 (verification in progress)

Authorized by the Phase 06 attachment and continuation. Reviewed existing instructions/specifications/status before editing; preserved prior reports, source and user data. Implemented football schema/migrations, granular grants, entity/season/fixture services, historical membership integrity, configurable sections, revision-owned associations, primary/featured curation, independent fixture aliases, typed eligible server reads, private API and administrative screens/editor preview. No public pages, live partner requests, GreenBall360 access, deployment/push or volume deletion.

Preservation fingerprints were captured before migrating development. Migrations 0009/0010 applied/reran in isolated test databases only at this point. Added broad football unit/integration/browser checks. Initial strict typing found optional UI data errors, corrected. First football integration run passed substantive cases but an audit assertion used `action` instead of `event`, corrected. Full regression found optional football snapshot property ordering broke SEO-only edits; normalized both snapshots through validation, then identity/editorial/workflow suites passed. Final commands, aggregate outcomes, development migration/preservation and screenshots will be appended after verification. No unrun checks claimed passed.

### Phase 06 packaged backend and first browser evidence

Final packaged lint/TypeScript and 25 unit tests pass. Fresh/rerun migration integration suites pass: identity 22, editorial 15, workflow 21, football 17 (75 records total including parent tests). Local migration/definition seed rerun passes; pre-existing staff/content/revision/publication/media fingerprints unchanged (staff 1, articles/authors/media 0). Drizzle reports 57 tables/no drift; audit reports 0 vulnerabilities; local/dev/test Compose configurations validate. Normal app/worker/DB/storage/Mailpit healthy; HTTP/DB smoke passes; runtime is uid/gid 1000 and app is bound to 127.0.0.1:3000.

First full packaged HTTPS browser run: 16 passed / 1 failed in 3.4 minutes. All Phase 01–05 browser regressions passed. Football creation persisted, but navigating to the detail page exposed a client null dereference in an empty primary selector (`undefined === undefined` did not establish loaded data). Fixed with an explicit loaded-object check. Added a browser runtime-error assertion, bounded selected-name hydration that retains private article access checks, and an actual restricted-worker football activation test. Reverification is in progress; this initial failure is not hidden or counted as a pass.

### Phase 06 selector race correction

The first corrected football-only browser rerun progressed through entity creation/section persistence but exposed an asynchronous selector race: a response for an earlier query could replace the visible choices immediately before Enter. Bound remote results to their query and ignore aborted responses, preserving keyboard operation rather than weakening the assertion. Selected-name hydration remains bounded and ownership-filtered. Actual restricted-worker football publication/pending-primary activation passes; football integration now 18/18, with lint/types/25 unit checks green before the final selector correction. Final packaged browser/check reruns remain pending.

Direct maintenance-only local count query confirms staff 1, roles 8, permissions 52, migrations 11, public tables 57, categories 9, topics 10, factual football hubs/fixtures/memberships 0, classification definitions 9 and section definitions 19. Query script is retained only in ignored `.test-fixtures/phase06-counts.mjs`; no record details or secrets printed.

### Phase 06 mobile verification findings

The production browser flow now reaches verified alias creation/history and persisted article placement preview. The 320px assertion exposed a real inherited form-style interaction: generic `width:100%` expanded football checkboxes and pushed their label text outside the panel. Added explicit checkbox dimensions/accent, comfortable label targets and removed duplicate detail-form padding. Applied the same constraints to expanded article placement controls and stacked match-type selectors. Added a narrow expanded-editor axe/reflow check and screenshot. A temporary isolated HTTPS development override was attempted for faster UI iteration, but cold compilation/dev-origin restrictions prevented acceptance; controls were not relaxed, and the isolated stack was restored to the production image. Final production/browser evidence remains pending.

Expanded article-panel reflow now passes, while axe identified one 16px featured-request checkbox with insufficient neighbor spacing. Football checkbox controls now have explicit 24px pointer targets; the same change covers entity/section/curation forms. Assertions remain unchanged except for precise diagnostics and selecting the intended success status when multiple valid notices coexist. Final production build/browser run is in progress.

The 24px target-size rerun showed the inline entity-configuration link partially overlapping the checkbox hit area (24px by 20px unobscured). Moved that link into a separate flex row with spacing and a 40px target. This preserves the full axe check and resolves overlapping interactions rather than masking the rule. Previous unrelated editorial/identity browser cases continue to pass; final run reconciliation follows.

### Phase 06 final UI verification

The complete football browser scenario passes (52.4s): real entity/season/fixture operations, alias verification/history, article destination preview, pending primary preparation, featured persistence, archive/restore, writer denials, expanded editor 320px reflow/axe and four hub theme/reflow/axe captures. Mobile light and desktop dark captures were visually reviewed. A small desktop membership-column width adjustment prevents the inherited action-column width from breaking lifecycle labels into fragments.

The adjacent identity lifecycle scenario encountered the real shared-proxy sign-in limit after the new football writer login. Added the established eleven-second authentication-window separation at that independent scenario boundary; application limits remain unchanged. Final suite rerun pending. One earlier automatic approval attempt was blocked by a usage-limit review failure, not an unsafe-action determination; execution became available again on the user's renewed completion request.

Final verification scope: generated host agent hooks appeared under `.github/modernize/.runtime` on continuation and produced unrelated unused-variable lint failures. Added narrow lint/build-context exclusions for that generated directory only; hooks and all application/test lint rules remain unchanged. The resulting production app rebuild passes. Final lint/type/unit/integration pipeline is running on the corrected source.

## Phase 06 final acceptance evidence — 2026-12-16

**Implementation and required local automated checks complete; ready for user review.** Final source: ESLint/strict TypeScript pass, 25 unit tests pass. Fresh retained isolated DB suites: identity 22, editorial/media 15, workflow 21, football 18 (76 test records total including parent tests), all pass with no skips. Actual restricted worker process inserts football editions and activates exact pending curation under limited credentials. Final production-style HTTPS Playwright: **17/17 pass, 3.8 minutes**; separate actual localhost `/admin` login/reflow/axe: **6/6 pass, 6.7 seconds**. Auth window spacing was corrected without relaxing/resetting production controls.

Production app/worker/tools/browser builds pass. Audit reports 0 known vulnerabilities; Drizzle reports 57 tables/no drift; eleven additive migrations and reruns pass; local/development/test Compose definitions validate. Local HTTP/DB smoke and pre-existing identity/editorial/revision/publication/media fingerprints pass. Counts: original staff 1, roles 8, permissions 52, categories 9, topics 10, no factual football hubs/fixtures/memberships; classifications 9 and section definitions 19. No account reset, factual sample seed or existing data deletion.

Final storage restart preserves the private image hash; app bucket creation remains denied. Worker graceful stop and fresh healthy heartbeat after restart pass. Isolated services stopped with `docker compose --env-file .env.test -f compose.test.yaml stop`; all volumes retained. Normal app/worker/DB/storage/Mailpit remain healthy, app nonroot uid/gid 1000, loopback port 3000 and Mailpit 8025.

Four competition desktop/mobile light/dark screenshots and the 320px expanded placement capture were regenerated by the passing suite. Mobile light and desktop dark reviewed visually; full axe/reflow checks remain enabled, including target sizing and overlapping controls. `docs/PHASE_06_REPORT.md` contains all 25 requested sections: actual schema, functionality, paths, dependencies, permissions, commands/results, screenshots, manual tests and limits. README/specifications/AGENTS/DECISIONS reflect actual Phase 06 architecture. Earlier reports and instructions preserved.

**Remaining implementation blockers:** none. Human screen-reader/zoom/full accessibility audit, public Lighthouse/capacity, production TLS/proxy/backup/load review remain unrun later gates. Public pages/live integrations/deployment remain outside Phase 06. No GreenBall360 access, push, deployment or Phase 07 implementation. Stop here for user review; Phase 07 requires a separate explicit instruction.

## TypeScript audit — 2026-12-17

Scope: audit the completed Phase 06 application, tooling and editor diagnostics only. Preserve the existing uncommitted Phase 06 work, account/data/volumes and security boundaries. No migrations, application features, deployment, Phase 07 or GreenBall360 access are authorized or performed by this audit.

Findings and fixes:

- Docker baseline strict TypeScript and ESLint passed. A separate strict unused-local/parameter check also passed; both options are now permanent in `tsconfig.json`. Existing `strict`, bundler resolution, Next plugin and the `@/*` alias remain intact. Required dependency peers resolve; optional native TypeScript/alternative database-driver peers are not required application modules.
- Initial editor-style scan covered 170 owned TypeScript files and reported **20 deprecated-use suggestions** ordinary `tsc` did not surface: 18 React form-event references, one Next image `priority`, one unload `returnValue`. The first custom scanner also reported TS5074 because it omitted the tsconfig filename; passing the real config path fixes this tooling error without changing incremental settings.
- Replace React form-submit annotations with `SubmitEvent` in `src/components/admin/workspace.tsx`, editorial `{assignment-editor,author-manager,collection-manager,media-browser,publishing-panel,workflow-workspace}.tsx` and football `{aliases,entity-form}.tsx`. Replace image priority in editorial `article-preview.tsx`; retain standards-based unsaved-edit protection in `use-draft.ts`. `tests/e2e/editorial.spec.ts` now explicitly requires the browser's unload confirmation before encrypted draft recovery.
- Remove the football entity form's double assertion using a checked property accessor and remove season non-null assertions in `football/detail.tsx`. The initial replacement exposed a union-index TS7053 during verification; narrow an opaque object before reading the unknown field instead. In editorial `rich-editor.tsx`, validate exported TipTap JSON with the existing parser and guard nullable editor callbacks rather than asserting their values/shapes.
- Windows `node_modules` contained only lock metadata, with no actual SDK/dependency declarations; `.next` declarations were missing. Actual VS Code Problems showed three errors in the open public layout: unresolved `next`, Node `process` and React namespace. Added `.vscode/settings.json` and `scripts/setup-editor.mjs` for the same locked Docker SDK plus real Next type generation. Direct Windows bind-mount copying was too slow; the helper uses a compressed archive and host extraction instead. Host files remain ignored editor artifacts; no host app execution or stubs.
- Add `scripts/audit-typescript.mjs` and `package.json` command `audit:types` for full-project compiler/language-service syntax, semantic and suggestion diagnostics. `README.md` and `docs/DEPLOYMENT.md` document repeatable Windows/Linux setup and limits; `docs/DECISIONS.md` records the choices and upstream Drizzle tooling notices. No dependency/lockfile change or diagnostic suppression.

Executed verification (Docker, final corrected source):

| Check | Actual result |
| --- | --- |
| `npm run audit:types` | PASS: TypeScript 5.9.3, 171 owned files, **0 syntax/semantic/suggestion diagnostics**. |
| `npm run typecheck` | PASS, including generated Next route declarations and strict unused-local/parameter checks. |
| `npm run lint` | PASS with `--max-warnings 0`; **0 errors, 0 warnings**. |
| `npm test` | **25/25 pass**, no skips. |
| `npm run test:integration` | Identity 22, editorial/media 15, workflow 21, football 18: **76/76 pass**, no skips; fresh retained test databases, migrations plus reruns, actual restricted worker and denial paths. |
| Production Docker builds | PASS: test tools/browser/production app and normal local production app. No build diagnostic bypass. |
| Actual host editor workspace | PASS: locked SDK extracted; real Next CLI generated `.next/types/routes.d.ts` and `root-params.d.ts`; `node node_modules/typescript/bin/tsc --noEmit` executed with `/workspace` bind-mounted through Docker, exit 0. This checks the actual host dependencies/config/aliases, not only container-installed packages. |
| Localhost browser login | **6/6 pass, 19.5s** on the refreshed local app: 320/768/1440px, both themes, keyboard/reflow/axe. |
| Local smoke and data counts | PASS before and after app refresh: HTTP/noindex/skip-link/robots/real DB health/absent routes/admin denial; staff 1, roles 8, permissions 52, migrations 11, tables 57, categories 9, topics 10, factual hubs/fixtures/memberships 0, classifications 9, section definitions 19. |
| Dependency/config review | Required peer tree check passes; `package-lock.json` unchanged; `npm audit --package-lock-only --audit-level=low`: **0 known vulnerabilities**. Local/development/test Compose definitions validate; diff whitespace check passes (Git emits existing Windows line-ending conversion notices). |

**Final HTTPS rerun passed 17/17 in 4.6 minutes** with fresh fixtures and one worker. Both previously timed-out MFA scenarios passed. The isolated stack was stopped with volumes intact. The local app remained healthy, and the final smoke test and read-only counts matched the baseline above. The editorial scenario already passes with the explicit `beforeunload` dialog assertion, encrypted recovery, Markdown/table export, previews/media and axe checks; the football scenario passes entity forms, curation and responsive themes.

Intermediate failures were corrected, not hidden: scanner config-path TS5074; initial union-key guard TS7053 (also caught by the first production build snapshot); ESLint caught 116 diagnostics in an audit-only copied React declaration under ignored test fixtures. Removed that copied reference file, retained all lint rules and reran the full final type/lint/unit pipeline successfully. Temporary archive/reference artifacts were removed; no maintained source or persistent data was deleted. The final source build passes.

VS Code verification completed on 2026-12-19: the earlier 2026-12-17 follow-up timed out, but the computer-use connection recovered on continuation. Directly inspected the Football Context window with the public layout open: Problems reports **"No problems have been detected in the workspace"**, status **"No Problems"**, language status **TypeScript 5.9.3 / tsconfig.json**. Verified Show Errors, Show Warnings, Show Infos and Show Excluded Files are enabled, Show Active File Only is disabled, and the text filter is empty. No filters or diagnostic settings were changed. The three previously observed missing Next/Node/React diagnostics have cleared in the actual editor. The final 171-file language-service scan complements VS Code's open-project state; this does not claim exhaustive behavior of every third-party editor extension.

Generated `next-env.d.ts` was refreshed by the real Next CLI to reference `.next/types/routes.d.ts` and `root-params.d.ts`; it was not hand-edited. Audit-only changed-path inventory: `.vscode/settings.json`, `tsconfig.json`, `package.json`, `next-env.d.ts`, `scripts/{audit-typescript,setup-editor}.mjs`, `src/components/admin/workspace.tsx`, editorial `{article-preview,assignment-editor,author-manager,collection-manager,media-browser,publishing-panel,rich-editor,workflow-workspace}.tsx` and `use-draft.ts`, football `{aliases,detail,entity-form}.tsx`, `tests/e2e/{editorial,identity,workspace}.spec.ts`, `tests/helpers/authentication-window.ts`, `README.md`, and `docs/{DEPLOYMENT,PROGRESS,DECISIONS}.md`. Other pre-existing Phase 06 working-tree changes remain preserved and are not audit changes.

Continuation evidence (2026-12-19): retained Docker stacks had stopped during the interruption and were restarted without volume deletion or initializers. Local smoke and all original development counts pass again; a fresh lockfile advisory audit reports 0 vulnerabilities. The first complete HTTPS rerun produced **15 passed, 2 failed, 13.5 minutes**: identity timed out at `identity.spec.ts:158` reading the MFA setup key, and writer enrollment at `workspace.spec.ts:41` clicking Verify code. Both exhausted the default 30-second test budget, which included an eleven-second authentication-window guard. No business assertion reported a failure. Moved that existing guard into `tests/helpers/authentication-window.ts`, a typed auto setup fixture with a separate 15-second setup budget, used by `tests/e2e/{identity,workspace}.spec.ts`. Assertions, execution timeouts and server security limits remain unchanged. This adds one owned TypeScript file; final scan reports **171 files, 0 diagnostics**. Strict type checking, ESLint, all 25 unit tests and the final production image build passed after the fixture change. VS Code also showed zero errors and warnings with the new fixture open. Expensive checks and the browser rerun now run sequentially. The earlier paused diagnostic container was unpaused and stopped before editing test files; it is not acceptance evidence.

Remaining install notices: stable Drizzle Kit's two deprecated `@esbuild-kit` transitive packages, plus npm 11's esbuild lifecycle-script trust-review notices. No scripts were blanket-approved or warnings suppressed. The existing scoped esbuild override and zero-vulnerability audit remain. These are toolchain install notices, not outstanding owned-source TypeScript/ESLint diagnostics. Legacy browser unload fallbacks are described in DECISIONS; the current Chromium browser scenario verifies modern behavior.

Reproduction commands (from the repository, PowerShell or Linux; editor setup commands are in README):

```sh
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools app browser
docker compose --env-file .env.test -f compose.test.yaml up -d --wait db storage mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools sh -c 'npm run audit:types && npm run typecheck && npm run lint && npm test'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -v .:/workspace -w /workspace tools node node_modules/typescript/bin/tsc --noEmit
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps browser
docker compose build app
docker compose up -d --no-deps --wait app
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
```

Normal local URLs: `http://localhost:3000`, `http://localhost:3000/admin`, `http://localhost:8025`. The original account, database records, storage and Docker volumes are preserved; no normal-database migration or seed ran. No security controls, role policies or database schema changed. Phase 07 remains unstarted. See DECISIONS for audit choices and README/DEPLOYMENT for editor setup.

## 2026-12-20 � Phase 07 reader preview

Partial implementation. See PHASE_07_REPORT.md for the route and file inventory, commands, 211-file type audit, production build, 27 unit and 76 integration results, separate browser runs including the recovery failure and successful rerun, 66 local screenshots, migration, storage limitations and remaining acceptance work. Continue Phase 07. Do not begin Phase 08.

## 2026-12-20 � Phase 07.1 persistent demo

Completed the local demo checkpoint. The development homepage is the empty fallback. Open http://127.0.0.1:3001 for the weekend edition and http://127.0.0.1:8026 for the prepared demo owner invitation. Both installations are running. See PHASE_07_1_REPORT.md for files, commands, preservation checks, screenshots and limitations.

Docker production build, strict TypeScript, zero-warning ESLint, 27 unit tests, 21 workflow and 18 football integration checks passed. Real Chromium captured 70 PNGs under test-results/demo. Confirmed 55 published and four nonpublic records after refresh, restart and rebuild. Negative guard checks passed. The first schedule date exceeded the allowed window and was corrected. No confirmed reset, personal MFA enrollment or byte-level storage comparison was performed. Phase 07 remains open. No Phase 07.2 or Phase 08 work started.

## 2026-12-26 · Phase 07.2 public visual redesign

Implemented and verified the shared redesign in the public route group. It covers the responsive masthead and drawer, homepage features and sections, story cards, shared page headers, filtered Match Analysis and the public footer. The bounded public reads, browser harness, before/after evidence, route inventory and manual review steps are documented in [PHASE_07_2_REPORT.md](PHASE_07_2_REPORT.md).

Docker build, strict TypeScript, zero-warning ESLint, 27 unit tests, all 76 isolated integration tests, four foundation Playwright tests, runtime smoke and 36 reader viewport/theme combinations passed. The final demo interaction run passed after correcting navigation synchronization and the header collision on long labels. Opened real screenshots against both references and corrected crop, heading, drawer and long-wordmark issues. The two local app services are healthy on http://localhost:3000 and http://127.0.0.1:3001. Demo checks confirmed 55 published and four nonpublic records. Runtime databases and volumes were reused without reseeding.

Phase 07 remains open for visual review. Owner approval, screen-reader testing and physical-device review remain open. Phase 07.3 and Phase 08 are unstarted.

## 2026-12-27 · Phase 07.3 premium article reading

Implemented the standard editorial, match analysis and evergreen guide layouts at the canonical article route using published records. Reused the approved public shell and existing TipTap, fixture, series, author, media and visibility boundaries. The report lists exact paths, commands, screenshot comparisons, verification and remaining review. [PHASE_07_3_REPORT.md](PHASE_07_3_REPORT.md)

The final app build, TypeScript audit of 224 files, strict TypeScript, ESLint, 30 unit tests, 79 integration tests and the main smoke and four foundation browser tests passed. The final demo passed 56 article viewport/theme cases and interaction checks. The phone stress case passed with a 16px share gutter. The published guide returns 200 on the demo and 404 on the main site, which has its original empty state. Both apps are healthy and share the final Docker image. The runtime databases and storage volumes were reused.

The first isolated HTTPS run exposed stale client workflow state while saving an assignment and opening Publish. The panel now waits for a fresh workflow version, with an automated delayed-response regression. See the report for the isolated browser rerun. Owner visual review, screen-reader review and physical-device testing remain open. This work stops at Phase 07.3.

Final isolated HTTPS rerun passed 16 of 16 in 5.8 minutes, including the delayed assignment refresh and exact approved-edition publish regression. The isolated test services were stopped with their volumes retained. The main and demo environments remain running and healthy.


## 2026-12-27 - Phase 07.4 football discovery

Implemented the shared leagues, competitions and teams directories, configured competition and team hubs, and separate Match Analysis archives. The scoped reads use active publications, explicit fixture relationships, eligible memberships and editorial curation. Individual articles retain `/articles/[slug]`. See the [implementation report](PHASE_07_4_REPORT.md) for the route map, affected paths, commands, visual comparisons and manual review steps.

The final Docker production build, TypeScript audit of 233 files, strict type check, zero-warning ESLint, 32 unit tests, 81 integration tests, migration drift check, dependency audit, main smoke and four foundation browser tests passed. The browser harness passed 112 populated and 24 main viewport/theme cases. Final screenshots were opened and compared with all five references. The inherited analysis reading case used an isolated published edition with an original tactical image, wide table, contents navigation and related stories. The main and demo data remain separate, with unchanged inspected counts.

Phase 07.4 is the scope boundary. Owner visual review, screen-reader review, physical-device and native zoom testing are open. The next roadmap checkpoint after owner review is Phase 07.5. Phase 07.5 and Phase 08 remain unstarted.


Isolated HTTPS Playwright passed 15 scenarios on the full run and timed out once in owner MFA setup. Both workspace scenarios passed on a targeted rerun with fresh isolated invitations, giving passing results for all 16 distinct scenarios across the runs. Both local apps remained healthy after the isolated test services stopped with volumes retained.

## 2026-12-28 - Phase 07.5 Knowledge Centre

Implemented the shared education landing, four category archives, topic directory and details, and ordered series catalogue and details. Canonical article URLs remain /articles/[slug]. The reader uses the same approved series order as the detail page. The previous Football Explained topic routes remain permanent redirects. Views use eligible published snapshots and the existing protected media routes.

Docker production build, TypeScript audit of 241 files, strict compilation, zero-warning ESLint, 34 unit cases, 82 integration cases, migration drift, Compose configuration, dependency audit, main smoke, four main Playwright cases and 126 populated/28 empty learning browser cases passed. The prior Phase 07.4 discovery interactions passed against the new image. Reviewed all six before/after page families and corrected the phone filters and topic link density. The first and final HTTPS evidence and the MFA synchronization investigation are recorded in the [implementation report](PHASE_07_5_REPORT.md).

The main and demo runtime DB and storage volumes remain isolated with their inspected editorial counts preserved. Owner visual, screen-reader, physical-device and native-zoom review remain open. No work beyond Phase 07.5 was started.


Final separated-origin HTTPS run passed 16 of 16 in 5.3 minutes in the definition-seeded isolated project. The corrected MFA case passed in 21.5 seconds. Both isolated projects stopped with volumes retained. Main and demo continued to return HTTP 200 for health on the shared final image. The next checkpoint after review is Phase 07.6.

## Phase 07.6 - Website customization

Extended the existing Website workspace with branding, navigation, homepage, Knowledge Centre, directory presentation, footer, institutional pages and review. Website edits now use persisted drafts and exact-revision publication. Institutional pages retain separate publication actions. Public article URLs remain `/articles/[slug]`.

The additive upgrade retained the original runtime app, database and media configuration, site settings and inspected editorial counts. See the [Phase 07.6 report](PHASE_07_6_REPORT.md) for changed paths, actual verification results, manual review and open gates. Phase 07.7 and later checkpoints remain pending owner review.

The final Docker production build, strict TypeScript, ESLint, 37 unit cases, 83 integration cases, isolated upgrade and rollback rehearsal, dependency audit and main smoke passed. The read-only demo passed 56 article, 112 discovery and 126 Knowledge Centre cases. The main and demo browser captures retained the baseline output, with 19 byte-identical pairs and one main desktop Teams capture that matched visually on the visual rebuild.

All 17 HTTPS scenarios have passing results across the release suite and focused retry. The final CSS-only build passed the targeted preview, responsive and error contrast checks. Both main and demo are healthy on the same image with their original volumes. The isolated stacks were stopped with volumes retained. Manual owner visual, screen-reader, native zoom and physical-device review remain open. The report links the screenshots and actual command results.

## Phase 07.7 - Technical search and responsive image delivery

Centralized published canonicals and indexability, added runtime launch policy, server-rendered metadata and structured data, XML inventories, Website search settings, article SEO previews and owner diagnostics. Implemented protected responsive WebP and AVIF with durable bounded generation and additive schema. Canonical articles remain at `/articles/[slug]`. Local and demo remain noindex.

The Docker build, type audit, strict TypeScript, zero-warning ESLint, 40 unit tests, 84 integration tests, main smoke and four main browser scenarios passed. The release passed all 17 fresh separated-origin browser scenarios. The first launch rehearsal found a build-time robots response. The corrected runtime route passed both separated HTTPS policy modes. Isolated additive migration, rollback and backfill rehearsal passed. See the [Phase 07.7 report](PHASE_07_7_REPORT.md) for commands, artifacts and remaining review gates. Follow-on phases remain on hold.

All 294 populated demo regression cases passed across article, football discovery and learning. Main and demo remain healthy on the same release image, with separate original volumes and matching inspected data fingerprints. The additive demo backfill prepared 53 assets and skipped two. The local lab report records faster image-heavy loads, individual timing increases and evidence limits. Await owner review of Phase 07.7.

## Phase 07.8 accessibility and final Phase 07 review

Remediated visible-label naming, guide anchor focus and reload positioning, skip link display and Website validation, focus and revision feedback. Overlapped independent directory and learning reads. Added isolated media corruption and withdrawal checks, rendered local crawl, object hashing and cross-engine review. Kept the existing design, permissions, URLs, dependency lockfile and database schema.

Final production build, zero-diagnostic TypeScript audit, strict typecheck, lint and migration drift passed. All 40 unit and 84 integration results passed, along with 18 fresh separated-host Chromium cases, four foundation checks, 294 populated regression cases and 142 targeted reader/browser cases. Firefox and WebKit passed their selected isolated Studio cases. Both original installations remain healthy on the same final images, with separate original volumes and matching checked data and object fingerprints. Local indexing stays locked. Rollback, separated HTTPS indexing simulations and an isolated logical DB restore passed.

Matched testing recorded 94 demo observations and 12 Lighthouse reports per build. Phone Competitions measured 201 ms median lab TBT against a 200 ms target. The production dependency audit reported zero, and the full audit reported one development dependency advisory. Detailed verification, retries, screenshots, limits and manual handoff are in the [implementation report](PHASE_07_8_REPORT.md), [issue register](PHASE_07_8_ISSUES.md) and [performance tables](PHASE_07_8_PERFORMANCE.md). Phase 07.8 is implemented pending owner and manual acceptance. Phase 08 remains on hold.

## Phase 07 owner handoff and Phase 08 authorization

On December 30, 2026, the owner’s Phase 08 request confirmed completion of the Phase 07 checklist. Completion is owner-reported. Individual screen-reader, native browser zoom and physical-device observations were not supplied. The Phase 07.8 dependency advisory remained open at that handoff and was audited separately in Phase 08.

## Phase 08 — SEO and quality

Added the public HTML site map, corrected later empty learning pages and archived category alias status, aligned education and feed discovery eligibility to published content, and hardened contested slug reservations. Kept the existing reader, Studio, publishing transaction, canonical article URLs and database schema. Both Node 24 npm audit commands reported zero vulnerabilities after the targeted lockfile update.

The final app and worker built successfully. The Docker static audit checked 268 files with zero diagnostics. Strict typecheck, zero-warning lint, zero schema drift, 40 unit tests, 86 isolated integration results and 18 separated-origin Chromium cases passed. The browser suite covered exact publishing, historical URL GET/HEAD 308s, withdrawal 404s, MFA, session and role boundaries, published metadata and the new utility in both themes. [Release report](PHASE_08_REPORT.md) · [Route matrix](PHASE_08_ROUTE_MATRIX.md) · [Issue register](PHASE_08_ISSUES.md) · [Security review](PHASE_08_SECURITY_REVIEW.md)

Both local installs are healthy on the final app and worker pair, noindex and on their separate original stores. The before/after row and media comparison matched, including all 534 demo objects. Main smoke and four browser cases passed. The final demo passed 294 established regression cases, 142 cross-engine cases and 27 additional site map cases. Main's empty XML and the demo's 124-entry sitemap passed the rendered checks after the QA crawler learned to recognize the legitimate empty-main inventory. The isolated indexing modes and read-only rollback passed. Lighthouse lab comparisons and the remaining Competitions variance are documented. Implementation and local verification are complete. Owner acceptance and individual human accessibility observations remain pending.

### Phase 08 PERF-02 follow-up

Ran nine fresh mobile Lighthouse samples per image against the isolated Competitions route. Baseline and current median TBT were 2,681 ms and 276 ms, with performance medians of 70 and 94. The earlier increase did not recur. Identical script and prefetch inventories and strongly varying host CPU calibration did not support an application regression. The absolute 95+ and 200 ms targets remain a lab follow-up. Application source, dependencies and reader behavior were retained. [Follow-up evidence](PHASE_08_REPORT.md#perf-02-follow-up--mobile-competitions)

The targeted mobile JS-on and no-script flows and all 112 existing discovery cases passed. Main and demo are healthy and noindex on the original Phase 08 images with separate stores. Database and media fingerprints match the Phase 08 release, including 534 demo media objects. The targeted review is complete and awaits owner approval.
