# Phase 02 implementation report

## 1. Executive summary

Phase 02 Identity & Database is implemented. The existing public foundation and PostgreSQL volume are preserved. Staff authentication is invitation-only, with verified email, Better Auth password/session/recovery handling, mandatory MFA for every initial staff role, live server-side permissions and a minimal protected studio entry. Separate administrative HTTPS origins are exercised in an isolated Docker test environment. No Phase 03 dashboard, publishing/editorial/media/football modules, public accounts, external integration or production deployment was implemented. GreenBall360 was not accessed or modified. No commit, push or external account creation was performed.

Automated checks pass. This establishes the tested local foundation; it does not establish full WCAG conformance, operational recovery readiness or production deployment readiness. No development owner account or default password was created. The operator must create their own local owner using the controlled procedure below.

## 2. Features implemented

- Drizzle schema and four additive SQL migrations; separate migration/runtime identities, explicit grants, pooling, migration checksum/rerun checks and transactions.
- Email/password staff login, verification and resend, password reset, logout, expiring/revocable sessions, invitation-only onboarding and public signup denial.
- Library TOTP enrollment/verification and single-use recovery codes. Enrollment alone cannot authorize a password-only session: a private per-session proof is required. Old sessions and secret-retrieval endpoints are covered by denial tests.
- Eight system roles, 16 permissions, extensible custom-role services, assignment/escalation protection, suspension/reactivation, session revocation and concurrent final-owner protection.
- Transactional one-time CLI owner creation without credential arguments, public bootstrap routes or default accounts.
- Responsive light/dark staff screens with native labels, visible focus, password visibility, validation, status/error states, bundled fonts and Lucide icons. Entry displays profile/roles and working logout; it explicitly leaves the full workspace to Phase 03.
- Configurable path/host routing, exact host/forwarded-header validation, clean subdomain URLs, isolated secure staff cookies, independent layouts/metadata/CSP, no-store/noindex and no marketing scripts.
- Mailpit capture, local delivery restriction, append-only runtime audit foundation, database-backed rate limits and bounded request bodies.

## 3. Files created and modified

The repository had no tracked application baseline: existing starter and Phase 01 files were untracked. Therefore this is a functional change inventory, not a Git diff claiming every untracked file is newly created in Phase 02. Existing instructions, prompts and historical documentation were preserved.

| Area | Phase 02 paths |
|---|---|
| Dependencies/config | `package.json`, `package-lock.json`, `next.config.ts`, `drizzle.config.ts`, `.env.example`, `.gitignore`, `.dockerignore` |
| Containers | `compose.yaml`, `compose.test.yaml`, `Dockerfile.test`, `docker/test/Caddyfile` |
| Migration history | `drizzle/0000_nappy_krista_starr.sql`, `0001_identity_policy.sql`, `0002_owner_recovery_policy.sql`, `0003_session_mfa_proof.sql`, `drizzle/meta/` |
| Routing/config | `src/proxy.ts`, `src/lib/identity-config.ts`, `src/server/host-policy.ts` |
| Server identity | `src/server/identity/{schema,db,auth,guards,permissions,staff,audit,email,http,rate-limit}.ts`; shared `src/server/database.ts` |
| UI/layout | `src/app/layout.tsx`, `src/app/(public)/layout.tsx`, `src/app/admin/layout.tsx`, `src/app/admin/studio.css`, `src/app/admin/[[...screen]]/page.tsx`, `src/components/identity/auth-screen.tsx` |
| Private adapters | `src/app/admin/api/auth/[...all]/route.ts`, `api/invitations/accept/route.ts`, `api/verify/route.ts`, `api/me/route.ts`, `api/staff/route.ts` |
| Operations | `scripts/{init-identity-env.mjs,db-provision.mjs,migrate.ts,identity-cli.ts,owner.ps1,prompt-owner.mjs,test-integration.mjs,setup-browser.ts,browser-https.sh,smoke.mjs}` |
| Tests | `tests/unit/host-policy.test.ts`, `tests/integration/identity.test.ts`, `tests/cli/owner.mjs`, `tests/e2e/identity.spec.ts`, `tests/helpers/identity.ts` |
| Documentation | `AGENTS.md`, `README.md`, `docs/{ARCHITECTURE,DATA_MODEL,DEPLOYMENT,SEO_QUALITY,DECISIONS,PROGRESS,PRD,ROADMAP,PHASE_02_REPORT}.md` |

The original public page, design, health behavior, scoped AGENTS files and Phase 01 test coverage remain. The obsolete expectation that `/admin` is absent is replaced with the requested authentication boundary; unrelated unknown URLs still return 404.

## 4. Dependency versions

| Component | Exact version |
|---|---|
| Node / PostgreSQL | 24.24.0 LTS / 18.7; digest-pinned container images |
| Next.js / React / React DOM | 16.5.1 / 19.3.1 / 19.3.1 |
| TypeScript / Tailwind + PostCSS | 5.9.3 / 4.3.5 |
| Better Auth / Drizzle adapter | 1.7.30 / 1.7.30 |
| Drizzle ORM / Drizzle Kit / pg | 0.45.4 / 0.31.11 / 8.23.1 |
| Zod / Nodemailer / Lucide React | 4.6.7 / 10.6.6 / 1.91.0 |
| Nodemailer types | 8.0.2 |
| Inter / Space Grotesk | Fontsource 5.3.1 each, locally bundled |
| ESLint / typescript-eslint / React Hooks plugin | 10.17.0 / 8.75.0 / 7.1.1 |
| Next ESLint plugin | 16.5.1 |
| Playwright / axe Playwright / tsx | 1.66.0 / 4.14.1 / 4.23.15 |
| Mailpit / Caddy test proxy | 1.29.2 / 2.10.2; digest-pinned images |

Exact lockfile retained. A narrow `@esbuild-kit/core-utils` override pins esbuild 0.25.12 to resolve tooling advisories. Final `npm audit` reports zero vulnerabilities. Upstream deprecated-loader/install-script review notices remain; no blanket install-script approval or forced peer resolution was used. Official library/framework docs and registry peer compatibility were reviewed before integration; installed Next route/proxy documentation was consulted as required by project instructions.

## 5. Database tables and migrations

Four migrations create 14 identity tables and policy constraints; no future domain tables are present:

`staff_user`, `staff_account`, `staff_session`, `staff_verification`, `staff_two_factor`, `staff_role`, `staff_permission`, `staff_role_permission`, `staff_user_role`, `staff_invitation`, `staff_setup`, `staff_audit`, `staff_rate_bucket`, `staff_auth_rate_limit`.

See [DATA_MODEL](DATA_MODEL.md) for per-table integrity rules. Auth IDs are library-generated UUID strings stored as text; role/permission IDs are stable strings. UTC timestamps, unique tokens/emails, relation FKs, composite assignment keys and query indexes are explicit. Invitation tokens are hashed; library credential/MFA handling stays within Better Auth. The migration identity owns DDL/history; the application receives runtime credentials only. Runtime schema creation, system-role/catalog/setup edits and audit update/delete are denied. Sensitive related operations use transactions and locks; owner protection also has database triggers.

The existing development cluster identifier remained `7718207729437364267` before and after stop/start. It contains four applied migrations, eight seed roles and zero staff accounts. No persistent volume was deleted. Fresh integration and CLI databases are created only on the separate isolated test PostgreSQL server and retained for review.

## 6. Authentication architecture

Better Auth uses the server-only Drizzle adapter, explicit administrative base URL/trusted origin, library scrypt hashing, verification/reset flows and TOTP/recovery plugin. Public registration is not exposed. The signup hook additionally requires a controlled provisioning context; owner/invitation services invoke it transactionally rather than exposing the signup endpoint.

Sessions expire after eight hours with a 30-minute refresh interval and a 15-minute fresh-session window for sensitive library operations. Verification links expire after one hour; resets after 30 minutes; invitations after 48 hours. Reset, role changes, suspension and administrative revocation invalidate sessions/pending challenges. Guards reload the current session, staff state, grants and MFA proof from the DB; authorization never trusts cached cookie role claims. Failed DB lookups produce safe errors rather than leaking SQL/parameters.

Email tokens are delivered in URL fragments and submitted by the UI; fragments are cleared after consumption. Custom verification has a fixed destination rather than accepting an arbitrary redirect. Library redirect validation uses its exact trusted origin. No custom password/MFA algorithm, trusted-device bypass, public account-delete or MFA-disable endpoint is exposed.

## 7. Roles and permissions

| Role | Initial grants |
|---|---|
| Owner | All 16, including `owners.manage` |
| Administrator | All except `owners.manage` |
| Editor-in-Chief | Studio, create/edit own/edit any, review, publish, SEO |
| Editor | Studio, create/edit own/edit any, review |
| Writer | Studio, create/edit own |
| SEO Specialist | Studio, SEO |
| Moderator | Studio, moderation |
| Analyst | Studio, create/edit own, analysis |

Administrative grants include invitations, role assignment, suspension, revocation, custom-role management and audit read. Future editorial grants are definitions only, not implemented editorial actions. Every initial role is privileged and requires MFA. Custom roles cannot grant capabilities beyond the acting staff member's authority or bypass protected owner/system-role rules. A replacement for the final active owner must be verified and MFA-enabled. There is no full staff/role-management UI in this phase.

## 8. Security controls and configuration

- `PUBLIC_ORIGIN`, `ADMIN_ORIGIN`, `DEPLOYMENT_ENV` and `ADMIN_ROUTING_MODE` select explicit origins/routing. Host mode always requires distinct HTTPS hosts; staging/production cannot use the local HTTP/path fallback. Branding is runtime-configurable through `SITE_NAME`.
- `TRUSTED_PROXY_TOKEN` authenticates the private reverse-proxy transport, alongside exact Host/forwarded host/protocol validation. Caddy overwrites forwarding/IP/private markers; the app repeats checks. It is not a substitute for staff authentication. Production backend ports must remain private.
- Production HTTPS cookies are explicit `__Host-staff.*`, Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. The public hostname receives no staff session cookie. Local HTTP uses `local-staff.*`, Path=/admin; this convenience has weaker shared-origin isolation and is not presented as production proof.
- Exact administrative Origin is required for custom mutations; public/sibling/null/missing origins are denied. Privileged auth endpoints are allowlisted, direct server calls remain guarded, duplicate session cookies are rejected, and administrative routes/Next alternate-entry paths are blocked on the public host.
- Request JSON is bounded to 16 KiB; Zod validates command payloads. Atomic DB rate limits and Better Auth's DB limiter provide shared-instance throttling. Audit includes fixed events/IDs and sanitized metadata, not payloads or secrets.
- Admin has nonce-based script CSP, private/no-store/noindex responses and independent metadata/layout. Public providers/marketing cannot enter through the shared layout. The unpublished public preview also remains noindex.
- No raw session token is returned in browser JSON. Auth/framework request/function/browser-forwarding logs are suppressed; do not print resolved Compose configuration or environment files.
- `BETTER_AUTH_SECRET`, migration credentials, proxy token and SMTP credentials stay server-only. Keep the encryption secret with protected backups; changing it can invalidate encrypted MFA material. Production rotation/recovery is an operational gate, not an implemented automatic rotation service.

New environment variables and defaults are listed in `.env.example`; initializers preserve existing nonempty settings and generate missing local secrets. `MIGRATION_USER/PASSWORD` belong only to tools. `SMTP_HOST/PORT/FROM/USER/PASSWORD/SECURE` configure future production delivery; local/test delivery is restricted to private Mailpit. `MAILPIT_PORT` defaults to loopback 8025. No live domain is hardcoded.

## 9. Docker services

| Service | Purpose / exposure |
|---|---|
| Local app | Non-root standalone build; `127.0.0.1:3000` |
| Local db | Original persistent PostgreSQL volume; no host port |
| Local Mailpit | Local profile, private SMTP, loopback dashboard 8025; mailbox SQLite volume survives restart; no relay |
| identity-tools | Disposable development/migration/maintenance image; migration credentials, no public port |
| db-provision | Controlled local/test role provisioning; bootstrap credential confined here and DB |
| Isolated test services | Separate DB/Mailpit/app/tools/browser/Caddy project and volumes; no host ports; no development data |

The test Caddy CA is trusted inside Chromium's container NSS store and by Node through `NODE_EXTRA_CA_CERTS`. No TLS-ignore flags, host DNS changes or host CA installation are used. No VPS deployment or production proxy configuration was applied. Mailpit is not a production email service.

## 10. Exact commands and reproduction

Run from the project root, sequentially and stop on failure. These are the actual command forms used for setup/final verification; repeated build/debug iterations used the same Compose projects. No host Node installation is needed.

```powershell
# Existing Phase 01 .env was preserved; identity settings were added.
docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-identity-env.mjs
docker compose config --quiet
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose --profile tools build db-provision identity-tools app
docker compose up -d --wait db mailpit
docker compose --profile tools run --rm db-provision
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose up -d --build --wait
docker compose ps
docker compose --profile tools run --rm identity-tools npm run test:smoke
docker run --rm football-context-identity-tools npm audit

# .env.test is exclusively generated; an existing file is never overwritten.
docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-identity-env.mjs --test
New-Item -ItemType Directory -Force -Path .test-fixtures,test-results | Out-Null
docker compose --env-file .env.test -f compose.test.yaml config --quiet
docker compose --env-file .env.test -f compose.test.yaml up -d --wait db mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools app browser
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run db:provision
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run db:migrate
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools sh -c 'npm run lint && npm run typecheck && npm test'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node tests/cli/owner.mjs
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm browser
docker compose --env-file .env.test -f compose.test.yaml stop
```

Prepare a fresh browser invitation before every lifecycle rerun. The invitation is consumed, so rerunning the browser alone does not reset the fixture. `db:generate` was also run after schema changes; migration 0003 was generated and applied additively. Never edit applied SQL or use schema push against the persistent DB.

Additional executed local-path browser command:

```powershell
docker run --rm --shm-size=1g --network container:football-context-app-1 --mount "type=bind,source=$((Get-Location).Path)\test-results,target=/app/test-results" -e TEST_BASE_URL=http://localhost:3000 -e TEST_ADMIN_URL=http://localhost:3000/admin football-context-identity-tests-browser npm run test:e2e -- --grep 'staff login'
```

Real outage verification stopped only this project's DB, requested `/api/health`, then restored the DB immediately. Cluster identity, migrations/role counts and non-root application UID were checked through Docker. A clearly labeled credential-free local smoke email was sent to Mailpit; dashboard persistence was verified after restart. No staff account was created in development for these checks.

For a fresh checkout, run `scripts/init-env.ps1` first; Linux uses its Docker `init-env.mjs` alternative. See [README](../README.md) for both OS instructions, hot reload, dependency-volume refresh, logs and exact safe restart commands.

## 11. Actual automated test results

| Check | Actual result |
|---|---|
| ESLint, max warnings 0 | PASS |
| Next type generation + strict TypeScript | PASS |
| Unit | PASS: 10 tests, 0 failures; final run 325 ms |
| Integration | PASS: 17 Node results (16 child cases plus parent), 0 failures; final run 6.83 s |
| Real owner CLI | PASS: stdin bootstrap creates exactly one owner; rerun refuses; no submitted password printed |
| Separate-origin HTTPS Playwright | PASS: 12 tests, 0 failures; final run 27.8 s |
| Local path login Playwright | PASS: 6 tests, 0 failures; 18.7 s |
| Production-style Docker build | PASS: optimized Next standalone build and app/tools/browser images |
| HTTP regression smoke | PASS: public page, empty state, noindex, skip link, DB health, robots, route denial |
| Dependency audit | PASS: 0 vulnerabilities in final audit |
| Compose validation | PASS: local, development override and isolated test definitions |
| Container health | PASS: local app, DB and Mailpit healthy; app runtime UID 1000 |
| Real DB outage/recovery | PASS: safe HTTP 503 in 1.51 s; restored health and same cluster |
| Persistence | PASS: original DB cluster retained; Mailpit test message survives restart |

Integration covers clean/repeated migrations and runtime SQL denial, owner/bootstrap, invalid/unverified login, cookies and MFA boundaries, recovery-code reuse, invitations including replay/expiry, RBAC/escalation, concurrent final-owner protection, suspension/session expiry/revocation, atomic throttling, password reset replay/expiry and audit secret absence. HTTPS browser tests cover public host/alternate-path denial, Origin rejection, disabled signup, anonymous APIs and the full invitation/email/login/MFA/profile/logout/recovery lifecycle. A real browser observes host-only secure cookies and verifies absence on the public hostname.

Earlier failing iterations were corrected and rerun: adapter UUID generation assumptions, TypeScript environment shape, CLI ESM/export setup, migration journal BOM, Next-injected forwarding headers, expected invalid-MFA status, Playwright option scope and ambiguous password locator. An audit attempted on the intentionally private Docker network failed DNS resolution; it was rerun in a disposable default-network image and passed. No control was disabled to pass tests. These historical failures are resolved; no known failing automated check remains.

## 12. Phase 01 regressions

All original five unit cases remain within the 10-test suite. All four public browser tests pass, including 320/768/1440 reflow, axe, keyboard behavior and unknown-route recovery. HTTP smoke confirms the honest empty foundation, robots/noindex and real DB health. The intentionally replaced `/admin` absence assertion now verifies protection/redirect behavior; unrelated absent routes remain unavailable. No public content, external script or partner data was introduced.

## 13. Local URLs

| Purpose | URL |
|---|---|
| Public preview | http://localhost:3000 |
| Staff login | http://localhost:3000/admin/login |
| Protected staff entry | http://localhost:3000/admin |
| Verification / recovery | http://localhost:3000/admin/verify-email / http://localhost:3000/admin/forgot-password |
| Readiness | http://localhost:3000/api/health |
| Mailpit dashboard | http://localhost:8025 |

Local app/DB/Mailpit are left running. The isolated test project is stopped with its volumes retained. `https://public.identity.test` and `https://admin.identity.test` are internal test-network addresses, not host-browser URLs. Configured ports may be changed as described in README.

## 14. Initial owner creation

There is no default account. After local migrations/startup:

```powershell
.\scripts\owner.ps1
```

Enter a local test email, display name and a unique 14–128-character password when prompted. Password input is hidden and piped over stdin, not passed in command arguments. If script policy blocks the wrapper, use the interactive Docker version:

```sh
docker compose --profile tools run --rm identity-tools node scripts/prompt-owner.mjs
```

Open Mailpit, follow the verification email, sign in, enroll an authenticator, save recovery codes privately and verify the TOTP. Bootstrap cannot be repeated. If delivery fails after the transaction commits, request verification from the existing account; do not delete it or attempt another bootstrap.

## 15. Manual testing

1. Open the public preview and unknown URL; review original appearance, skip link and return link. Readiness should return a generic healthy response.
2. Visit `/admin` before signing in: it must redirect to staff login. Review login at narrow/mobile/desktop widths in both themes; tab through controls, toggle password visibility, submit invalid fields and review errors. Check screen reader output and 200%/400% zoom manually; these human checks remain outstanding.
3. Create and verify the owner as above. Confirm unverified login cannot enter. Enroll TOTP, enter the studio and inspect only the appropriate profile/role information. Log out and confirm the entry/API is unavailable; signing in again requires a second factor.
4. Request a password reset. Open the Mailpit link, choose a new password and confirm the previous session/password is invalid. The link cannot be reused. Test one recovery code and keep the rest private.
5. Create a local writer invitation with the command below. Accept through Mailpit, verify the new address, enroll MFA and confirm the writer role. Reusing the invitation must fail. Invitations/passwords are not shared in this report.

```powershell
@{ email = 'writer@local.test'; roles = @('writer') } | ConvertTo-Json -Compress | docker compose --profile tools run --rm -T identity-tools npm run staff:invite
```

6. Use the automated isolated suite to verify role/escalation/suspension/final-owner behavior; there is intentionally no later-phase management dashboard. Review denied-host/origin requests through that HTTPS harness rather than claiming shared localhost proves isolation.
7. View local logs and safely stop/restart without removing volumes:

```powershell
docker compose logs --tail=100 app
docker compose logs --tail=100 db
docker compose stop
docker compose start
docker compose up -d --wait
```

Do not print secret files, paste MFA material into reports or delete persistent Docker volumes.

## 16. Screenshots

Real browser captures are retained locally in ignored `test-results/`:

- [Desktop login, light](../test-results/staff-login-1440-light.png)
- [Desktop login, dark](../test-results/staff-login-1440-dark.png)
- [Mobile login](../test-results/staff-login-320-light.png)
- [Invitation](../test-results/staff-invitation.png)
- [MFA enrollment before revealing secrets](../test-results/staff-mfa-enrollment.png)
- [Authenticated entry with disposable test profile](../test-results/staff-entry.png)

Also captured: 768px and remaining theme/width combinations plus the public foundation. No screenshot intentionally includes an authenticator key or recovery codes. Automatic secret-bearing auth failure captures/traces are disabled. Screenshots are local evidence, not committed production assets.

## 17. Outstanding limitations and risks

- Manual screen-reader, zoom and full WCAG 2.2 AA review remain unexecuted. Automated axe detected no violations on the tested public/login variants; this is not a conformance certificate. Lighthouse, load, penetration and broad browser-matrix testing were not run in Phase 02.
- No real SMTP/provider, VPS deployment, production DNS/TLS/proxy, backup restore, encryption-key rotation or emergency owner/MFA recovery drill has been executed. Preserve the auth encryption secret with backups and verify these operations before launch. Local CLI is privileged maintenance access, not a public recovery mechanism.
- Rate-limit retention/tuning, audit retention/access operations and deployment monitoring need launch operations review. Fixed-window rate limiting is an initial bounded protection, not a general DDoS service.
- No public registration, reader identity, CMS, real analytics, role-management UI or full admin dashboard is present. Editorial permission names reserve future capabilities only.
- Dev/test secrets and fixtures remain ignored local files; test databases/volumes are retained rather than deleted. The operator should retain access controls and manage their lifecycle deliberately.
- Git files remain untracked as at task start; no commit/push was authorized or performed. Audit results and dependency compatibility are point-in-time evidence.

## 18. Acceptance criteria status

| Criterion | Status |
|---|---|
| Identity-only schema, additive migrations, separate privileges, preserved volume | Implemented; clean/rerun/denial/persistence checks pass |
| Better Auth staff verification, recovery, sessions and invitation-only onboarding | Implemented; integration and browser lifecycle pass |
| Initial roles, granular permissions, escalation/final-owner/suspension guards | Implemented; denied and concurrent cases pass |
| Controlled transactional owner CLI without defaults or public bootstrap | Implemented; real isolated CLI and service tests pass; local owner intentionally awaits operator input |
| Dedicated HTTPS origins, host validation, secure isolated cookies and CSRF | Implemented; policy/unit and real separate-origin HTTPS browser checks pass |
| MFA for privileged initial roles and recovery-code replay protection | Implemented; per-session proof and denial/recovery tests pass |
| Responsive accessible authentication and minimal protected entry | Implemented; responsive/axe/keyboard/browser checks pass; human accessibility review outstanding |
| Mailpit and sanitized audit foundation | Implemented; local capture/persistence and lifecycle/audit tests pass |
| Docker development/testing, production-style build, Phase 01 regressions | Pass; no VPS deployment claim |
| Documentation, screenshots, manual instructions and scope boundary | Complete; operational/manual limitations explicitly recorded |

## 19. Recommended next phase

Phase 03, as scoped in the roadmap, after review and explicit authorization. Do not auto-advance. First perform the local owner/manual review above; carry the outstanding operational and accessibility checks into their appropriate gates. The identity module provides reusable guarded services for the future administrative workspace without requiring the dashboard or editorial modules now.
