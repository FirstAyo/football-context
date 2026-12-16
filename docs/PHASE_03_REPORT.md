# Phase 03 — Modern Administrative Dashboard

## 1. Executive summary

Phase 03 replaces the temporary authenticated entry with a responsive editorial workspace and functional identity-management interfaces. Overview, staff, invitations, custom roles, audit and personal settings use real PostgreSQL data and the existing Better Auth/authorization services. Navigation exposes only implemented, authorized destinations. The public foundation, administrative-origin architecture, existing local owner and PostgreSQL volume are preserved.

No Phase 04/editorial/media/football/publishing/audience/integration feature, external deployment, account creation with external services, Git commit or push was performed. GreenBall360 was not accessed. Prior instructions/reports remain. Automated results and human/operational limitations are separated below.

## 2. Implemented functionality

- Desktop/sidebar compact and expanded modes, persisted group disclosures, accessible mobile drawer, active links, breadcrumbs, profile/logout and skip link.
- System/light/dark themes shared with authentication; optional browser persistence for non-sensitive preferences only.
- Real role-aware overview: authorized staff/suspension/invitation counts, recent audit events, own access and security status. No invented editorial/visitor/revenue data.
- Staff search, role/status filters, sorting, server pagination, details, invitation action, role assignment, suspension/reactivation and session revocation, with confirmations and server enforcement.
- Invitation creation/history/status, resend with token rotation and 48-hour expiry, explicit revoke and local Mailpit delivery.
- Protected role descriptions/grants/assignment counts and grouped permissions; authorized custom-role creation/update/deletion with session invalidation and protected-role/owner safeguards.
- Own display-name editing, read-only verified email, password change, own sessions, revocation, mandatory MFA status and password-protected recovery-code regeneration.
- Read-only audit search, exact event/date filters, UTC timestamps, actor/target, sanitized metadata and pagination.
- Reusable forms/tables/dialogs/status/feedback, loading/error/empty states and responsive layouts. Actions persist; no fake destinations or marketing scripts.

## 3. Files created and modified

The repository already had untracked starter/application files, so the following is a functional inventory rather than a tracked Git diff. No user work was discarded.

| Area | Paths |
|---|---|
| Shared routing/navigation | New `src/lib/admin-navigation.ts` |
| Private read/account services | New `src/server/admin/queries.ts`, `src/server/admin/account.ts` |
| Reusable UI | New `src/components/admin/primitives.tsx`, `preferences.ts`, `shell.tsx`, `workspace.tsx`, `account-settings.tsx` |
| Route shell/states | Updated `src/app/admin/[[...screen]]/page.tsx`, `layout.tsx`; new `workspace.css`, `loading.tsx`, `error.tsx` |
| Private APIs | New `src/app/admin/api/workspace/route.ts`, `api/account/route.ts`; updated `api/staff/route.ts`, `api/auth/[...all]/route.ts` |
| Existing identity | Updated `src/server/identity/{staff,audit,schema}.ts`; authentication theme compatibility in `src/components/identity/auth-screen.tsx` |
| Database | New `drizzle/0004_big_ink.sql`, `drizzle/meta/0004_snapshot.json`; updated `_journal.json` |
| Test/fixtures | New `tests/unit/admin-navigation.test.ts`, `tests/e2e/workspace.spec.ts`; updated `tests/integration/identity.test.ts`, `tests/e2e/identity.spec.ts`, `scripts/setup-browser.ts`, `playwright.config.ts` |
| Documentation | README, PROGRESS, DECISIONS, DESIGN_SYSTEM, ARCHITECTURE, DATA_MODEL, SEO_QUALITY, ROADMAP and this report |

Source formatting was applied consistently; the scoped admin AGENTS document was formatted without changing its instructions. No new app dependency or environment variable was introduced. Public foundation source and historical Phase 01/02 reports remain intact.

## 4. Dependencies and rationale

Unchanged locked application stack: Node 24.24.0 LTS, PostgreSQL 18.7, Next.js 16.5.1, React/React DOM 19.3.1, TypeScript 5.9.3, Tailwind/PostCSS 4.3.5, Better Auth/Drizzle adapter 1.7.30, Drizzle ORM 0.45.4/Kit 0.31.11, pg 8.23.1, Zod 4.6.7, Nodemailer 10.6.6, Lucide React 1.91.0, Fontsource Inter/Space Grotesk 5.3.1. Testing retains Playwright 1.66.0, axe Playwright 4.14.1 and tsx 4.23.15; ESLint 10.17.0 and existing strict TS tooling. Containers retain pinned Node/PostgreSQL/Mailpit 1.29.2/Caddy 2.10.2/Playwright image digests.

Native accessible primitives extend the existing studio styling rather than installing another component system. Prettier 3.10.2 was verified through the registry and used in a disposable Docker formatter; it was not added to application dependencies. Better Auth account/session methods were checked against [official session guidance](https://better-auth.com/docs/concepts/session-management) and the installed library/types. Installed Next layout guidance was read before code. Final dependency audit: zero vulnerabilities, a point-in-time result.

## 5. Administrative route inventory

All paths below are local. Remove the `/admin` prefix for the configured dedicated HTTPS administrative origin. Origins are never inferred from branding or an untrusted Host.

| Page | Permission |
|---|---|
| `/admin` | `studio.access`; data widgets additionally check management/audit grants |
| `/admin/staff` | `staff.roles` |
| `/admin/staff/[id]` | `staff.roles`; bounded UUID detail lookup |
| `/admin/invitations` | `staff.invite` |
| `/admin/roles` | `roles.manage` |
| `/admin/audit` | `audit.read` |
| `/admin/account` | `studio.access`, own data only |

Phase 02 login, recovery, verification, invitation, MFA and denied/session-state pages remain. New `GET /admin/api/workspace?screen=...` uses the same guarded loaders. New `POST /admin/api/account` accepts strict profile/own-session commands. Existing `/admin/api/staff` now also accepts invitation resend/revoke and custom-role update/delete. Existing auth adapter handles password and recovery-code changes with recent-session checks. APIs reject unauthorized operations; page guards redirect to login/MFA/access-denied as appropriate. Unknown modules remain unavailable.

## 6. Navigation architecture

`src/lib/admin-navigation.ts` contains Workspace, Content, Football Data, Website, Audience & Growth, Administration and Personal configuration. Future items have no functional route/permission entry and are not rendered. `visibleNavigation` filters the six implemented destinations against grants loaded by the server. A shared validated prefix helper handles local versus clean host-mode URLs.

This is presentation, not authorization. Direct URLs, API queries and mutations independently load live session/MFA/permission state. Writers see Overview and Account; owners/admins see appropriate management destinations. Header/profile/footer links also use the centralized helper.

## 7. Reusable component inventory

| Component/pattern | Behavior |
|---|---|
| `AdminShell` | Responsive navigation, compact mode, groups, breadcrumbs, user disclosure, theme/logout and main landmark |
| `PageHeader` / section heading | Consistent title, description and authorized actions |
| Statistic cards / `Status` | Real values, labels and status text; color not the sole signal |
| `Table` / `Pagination` | Captions, column headers, keyboard-focusable contained scroll region, GET/server pages |
| `SearchField` / filters | Labeled GET search, allowlisted sorting, role/status/date/event filters and reset |
| `Menu` | Semantic disclosure, Escape/outside close, visible action controls, focus restoration |
| `Dialog` / drawer | Native modal focus trap, Escape/backdrop/close, named title and trigger focus return |
| `Field` / checkbox groups | Native labels, bounded input, validation and permission grouping |
| `Feedback` / `useCommand` | Busy state, sanitized errors, status toast/dismiss and server refresh after success |
| `EmptyState` / `LoadingState` / error boundary | Honest results, loading skeleton and retry without exposing DB errors |
| Account tabs | Roving focus, Arrow/Home/End keys, linked tab panels |

See DESIGN_SYSTEM for extension rules. Search suggestions were not added: there is no separate suggestion dataset/service appropriate to this bounded directory. No inert bulk actions were introduced.

## 8. Role and permission behavior

The existing eight roles/16 permissions remain the sole authorization model. No new permission definition was introduced. Directory/detail visibility uses existing assignment authority. Invitation creation/resend/revoke additionally recheck assignment/grant/owner authority. Protected system roles cannot be edited/deleted; their assignment counts and grouped grants are readable by authorized role managers.

Custom roles require studio access and remain privileged/MFA-required so mandatory enrollment is reachable. Creation is bounded to 200 total roles. Editing checks both existing and proposed grants against the actor, preventing an editor from stripping/manipulating a role above their authority. Updates revoke assigned staff sessions/challenges; deletion requires no assignments. Final active-owner invariants remain in services and DB triggers, including concurrent demotion protection and verified/MFA-capable replacement requirements.

## 9. Staff and invitation management

Staff results project names/emails/roles, active/suspended/unverified state, MFA/verification status and creation/update dates. Search handles literal wildcard input and parameterized SQL; role/status filters and sorting run on the server. Pages contain 20 rows with a maximum requested page of 1000. Detail routes show the same appropriate profile/security facts. No credential/hash/token/MFA secret is returned.

Role assignment, suspension/reactivation and full session revocation reuse the Phase 02 locked services and audit events. Session/permission changes apply according to existing live checks and invalidation policy. Sensitive actions require confirmation; failures keep the dialog open with sanitized feedback.

Invitation management returns only safe projections. Display precedence: accepted, revoked, expired, pending. Resend is permitted only for pending/expired records, atomically rotates the hash and gives 48 hours; prior links fail. Revocation prevents acceptance. Creating a new invitation retires earlier unaccepted/unrevoked records for that email. Delivery follows commit through local Mailpit; failed delivery can be retried with another rotation. Accepted/revoked records cannot be resent. No raw token is visible in dashboard/audit.

## 10. Account and security management

Display name is editable through Better Auth; email is read-only because changing a verified address needs a deliberate verification workflow. Own-session projection includes ID/current marker/device description/creation/expiry, at most 50 results, with no raw tokens or IPs. IDs are translated to library session tokens only on the server for revocation; another user's session cannot be targeted.

Password change, own-session security actions and recovery-code regeneration require complete MFA and session creation within 15 minutes; password operations additionally use the library's password checks. Password changes always force other-session revocation, then the UI signs out and requests login/MFA again. Personal session revocation and password changes also delete pending MFA challenges; integration checks that these pending challenges do not survive personal revocation. Recovery-code regeneration replaces prior codes, shows them transiently and clears the display on close. No MFA disable/trusted-device bypass or unnecessary custom authentication algorithm was added. System/light/dark and sidebar preferences are browser-only and non-sensitive.

## 11. Audit viewer

Read-only `audit.read` interface shows UTC time, fixed event, actor, affected user/resource when available and a strict metadata allowlist. Search covers event/person names; exact event and inclusive UTC date-range filters are supported with pagination. Resource UUIDs are recorded for new invitation/custom-role events. Display allows only validated resource UUID/count fields; arbitrary stored metadata keys are excluded. No general update/delete interface exists, and runtime DB audit privileges remain SELECT/INSERT only.

## 12. Database changes

`0004_big_ink.sql` adds `staff_invitation.revoked_at` and `staff_role.description`, with descriptions for seeded roles. Five migrations total; still 14 identity tables. Earlier applied SQL was not edited. Clean/rerun migrations and restricted runtime SQL checks pass on fresh isolated databases.

Development had one staff account, eight roles and four migrations before upgrade. After the additive migration: one staff account, eight roles, five migrations; cluster identifier remains `7718207729437364267`. Existing account/password/MFA records are not touched by this SQL or automated fixtures. No persistent application data or volume was deleted.

## 13. Security controls and verification

All Phase 02 host/proxy, exact trusted origin, secure host-only cookies, CSRF, session/MFA, suspended-account, owner, safe-redirect, validation, shared rate-limit, private caching, CSP and noindex boundaries remain. New read/account adapters repeat them, and loaders do not rely on shell visibility. Projection allowlists prevent secrets reaching browser data. Database errors are converted to generic messages before framework logging. Admin introduces no advertising/marketing/external browser requests.

The HTTPS tests use distinct public/admin hosts with a trusted internal Caddy CA inside Docker. They retain cookie isolation/public-host denial and sibling-origin mutation checks; no disabled TLS verification or host trust/DNS modification. Browser suites share a proxy IP, run serially and wait for the real sign-in window instead of weakening authentication limits.

## 14. Exact executed command forms

Run sequentially from the project root; stop on failure. No host Node installation is required.

```powershell
docker compose ps
docker compose config --quiet
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose --env-file .env.test -f compose.test.yaml config --quiet
docker compose --profile tools run --rm identity-tools npm run test:smoke
docker compose --profile tools build identity-tools
docker compose --profile tools run --rm --volume "${PWD}/drizzle:/app/drizzle" identity-tools npm run db:generate

docker compose --env-file .env.test -f compose.test.yaml up -d --wait db mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools app browser
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run db:migrate
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools sh -c 'npm run lint && npm run typecheck && npm test && npm run test:integration'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node tests/cli/owner.mjs
docker run --rm football-context-identity-tests-tools npm audit
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm browser

docker compose --profile tools build app identity-tools
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose up -d --wait
docker compose --profile tools run --rm identity-tools npm run test:smoke
```

The installed Next layout guide was read using the tools image before implementation. Prettier was run in a disposable `node:24.24.0-bookworm-slim` container with the repository bind-mounted, `npx --yes prettier@3.10.2 --write` targeting the changed source/tests. Dependency/image versions were not upgraded. Final packaged-image verification reused the completed local app image under the isolated test tag with `docker image tag football-context-app football-context-identity-tests-app`, then recreated the isolated app and prepared fresh fixtures. A packaging verification run was interrupted and repeated; it is not counted as a passing run.

Fresh-machine `.env`/isolated initializer/provisioning commands, Linux mount syntax and exact safe logs/stop/restart commands remain in README. Fixtures never target development. Before each browser lifecycle rerun, generate fresh invitations; consumed invitations cannot be reused. No `down -v`, prune or production credential/data command was used.

Additional executed local-path check (no owner credentials required):

```powershell
docker run --rm --shm-size=1g --network container:football-context-app-1 --mount "type=bind,source=$((Get-Location).Path)\test-results,target=/app/test-results" -e TEST_BASE_URL=http://localhost:3000 -e TEST_ADMIN_URL=http://localhost:3000/admin football-context-identity-tests-browser npm run test:e2e -- --grep 'staff login'
```

## 15–16. Actual tests and regressions

| Check | Actual outcome |
|---|---|
| Existing health before implementation | PASS; app/DB/Mailpit and HTTP smoke |
| ESLint (`--max-warnings 0`) | PASS |
| Next route types + strict TypeScript | PASS |
| Unit | PASS: 12 tests, 0 failures; 0.52 s |
| Integration | PASS: 22 Node results (21 children plus parent), 0 failures; 8.12 s |
| HTTPS Playwright | PASS: 14 tests, 0 failures; final packaged-image run 1.1 minutes |
| Real isolated owner CLI | PASS: one owner created, repeat refused, submitted password not printed |
| Compose/schema consistency | PASS: all three Compose modes; Drizzle reports no further schema changes |
| Local `/admin` login Playwright | PASS: 6 tests, 0 failures; 12.8 s; no real-owner authentication or mutation |
| Production-style Docker build | PASS; standalone app/tools/browser images |
| Dependency audit | PASS; 0 vulnerabilities |
| Local upgrade and HTTP smoke | PASS; original volume/owner count retained, five migrations |

Integration adds directory authorization/search/filter/real multi-page results and safe SQL input, invitation rotation/revoke/replay, custom-role edit/delete/protected/escalation behavior and affected-session invalidation, own-profile allowlisting/session boundaries/recent-auth denial, and audit redaction/date/event reads. Earlier identity bootstrap, migration privileges, MFA proof/recovery replay, reset/session expiry, suspension, concurrent final-owner protection and rate-limit tests remain.

Browser coverage retains all four Phase 01 public tests and eight Phase 02 login/lifecycle/boundary tests. New workspace tests cover authorized navigation versus direct denied URLs/APIs, responsive overview at 320/768/1440 in light/dark with axe, skip link, persisted compact sidebar, mobile drawer Escape/focus, real invitation email/rotation/revoke, custom-role creation, staff assignment/suspend/reactivate/filter, profile persistence, MFA recovery-code regeneration, password change/relogin and audit event visibility. No external browser request is observed in the owner workflow. Automated axe detects zero violations on tested variants; full WCAG conformance is not claimed.

Resolved early failures: JSX returned inside try/catch and unused import; missing drawer focus return; suites exceeding real sign-in throttles. Corrected code/tests were rerun. Test sequencing now respects the pinned auth window and does not loosen any production check. The final verification run uses the completed production image. No known failing automated check remains; human/operational checks below are not represented as passed.

Playwright runner artifacts now live in `test-results/artifacts`; intentionally retained screenshots live in the parent `test-results/`. This prevents a filtered regression run from clearing another report's screenshots. After identifying the original default-output cleanup behavior, the full HTTPS suite was rerun to regenerate the retained evidence.

## 17. Screenshots

Real screenshots of disposable test identities are retained in ignored `test-results/`:

- [Desktop overview, light](../test-results/dashboard-1440-light.png)
- [Desktop overview, dark](../test-results/dashboard-1440-dark.png)
- [Mobile overview, light](../test-results/dashboard-320-light.png)
- [Mobile overview, dark](../test-results/dashboard-320-dark.png)
- [768px overview](../test-results/dashboard-768-light.png)
- [Staff directory](../test-results/staff-directory-desktop.png)

Phase 02 login/invitation/MFA-before-reveal screenshots are also regenerated by the regression suite. Intentional captures exclude recovery codes/authenticator secrets. Screenshot counts reflect actual retained test records, not production statistics.

## 18. Local URLs

- Public preview: http://localhost:3000
- Login / overview: http://localhost:3000/admin/login / http://localhost:3000/admin
- Staff / invitations: http://localhost:3000/admin/staff / http://localhost:3000/admin/invitations
- Roles / audit: http://localhost:3000/admin/roles / http://localhost:3000/admin/audit
- Personal settings: http://localhost:3000/admin/account
- Health / Mailpit: http://localhost:3000/api/health / http://localhost:8025

Use the existing local owner and MFA; no replacement/default account was created. Unauthorized staff see only their permitted tools. Isolated HTTPS names are container-network addresses, not host browser URLs.

## 19. Manual review

1. Sign in as the existing owner with MFA. Check real overview counts against staff/invitation lists; verify that public preview remains unchanged.
2. Collapse/expand sidebar and groups, reload to check persistence, and review system/light/dark. At narrow width, open the drawer, tab through links, press Escape and confirm focus returns to its button. Test skip link, tables, menus, dialogs and account tabs by keyboard.
3. Create a disposable staff invitation in the UI. Use Mailpit to accept/verify/enroll MFA. Resend another pending invitation and verify the old link fails; revoke one and confirm its link fails. Accepted/revoked invitations should have no resend action.
4. Search staff by name/email, filter role/status, change sort and pagination, open details, and assign/suspend/reactivate/revoke the disposable account. Confirm final-owner and unauthorized owner-role operations fail without changing the invariant.
5. Inspect system roles and create a studio-access custom role. Assign it, edit its grants and confirm affected sessions are invalidated. Assigned custom roles cannot be deleted; unassigned ones can be deleted after confirmation.
6. In Account, save a display name and reload; email stays read-only. Inspect own sessions, revoke another session, regenerate/save recovery codes privately and close the dialog. Change password, then sign in with the new password and MFA. Sensitive operations after 15 minutes require a fresh sign-in.
7. Search/filter audit by event/person and UTC dates; records have no edit/delete action and no secret metadata. Sign in as the disposable writer to check that administration navigation, direct pages and APIs are denied.
8. Perform real 200%/400% zoom, screen-reader and contrast review on the browser/OS combination you intend to support. These human checks remain outstanding, despite automated reflow/axe coverage.

Logs and safe lifecycle commands:

```powershell
docker compose logs --tail=100 app
docker compose logs --tail=100 db
docker compose stop
docker compose start
docker compose up -d --wait
```

Do not delete volumes, print `.env`, expose recovery codes or run browser fixture tooling against the development database.

## 20. Outstanding limitations and risks

- Human screen-reader, real zoom and full WCAG 2.2 AA verification remain unexecuted. Automated checks cover selected rendered variants, not every assistive technology/browser. Lighthouse, load, penetration and broad browser-matrix testing were not run.
- No real SMTP/provider/VPS/DNS/TLS deployment, backup restoration, key rotation or emergency owner/MFA recovery drill. Existing launch operational gates remain. Mailpit is local capture, not production delivery.
- Profile email/address change and authenticator replacement/emergency recovery workflows are deliberately unavailable; mandatory MFA remains intact. Recovery-code regeneration is supported. A session older than 15 minutes requires sign-out/sign-in for sensitive personal actions.
- Staff pagination is offset-based (20 per page, max page 1000), roles capped at 200, own sessions capped at 50 and audit results bounded. Further indexing/pagination/tuning should follow measured growth. No export, bulk mutation or editable audit mechanism is implied.
- Delivery occurs after the invitation transaction commits; a delivery error requires another rotation/resend. Rate-limit/audit retention, monitoring and production policy tuning remain operational work.
- Local browser preferences may briefly resolve from the server's light fallback during hydration; no private data is loaded from preferences. Local `/admin` shared-origin mode retains the documented weaker isolation; production assurance comes from separate-origin HTTPS tests and later deployed verification.
- Test DBs/volumes and ignored screenshots/fixtures are retained. Git remains uncommitted/unpushed, as requested. No later-phase manager is represented as finished.

## 21. Acceptance status

| Requirement | Status |
|---|---|
| Healthy baseline, preserved public foundation/local owner/volume | Verified |
| Responsive themed shell, functional permission-aware navigation | Implemented; browser/axe/keyboard checks pass |
| Real authorized overview and reusable components | Implemented; query/data and browser checks pass |
| Staff search/filter/sort/pagination/details/actions | Implemented; integration/browser coverage passes |
| Invitation create/history/resend/revoke/Mailpit | Implemented; token rotation/replay/delivery checks pass |
| Protected system roles and authorized custom management | Implemented; denial/assignment/session tests pass |
| Own profile/password/session/MFA security settings | Implemented; library/service/browser checks pass |
| Read-only filtered audit with redaction | Implemented; authorization/redaction/filter checks pass |
| Phase 02 security/HTTPS boundaries and Phase 01 regressions | Retained and passing |
| Required documentation/screenshots/report | Complete; human/operational limitations stated |

## 22. Recommended next phase

Phase 04 Editorial & Media, only after review and a separate explicit task. Do not auto-advance. Perform the owner/manual review above and retain outstanding accessibility/operational checks for their appropriate gates. No Phase 04 implementation was started.
