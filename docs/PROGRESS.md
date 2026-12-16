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
