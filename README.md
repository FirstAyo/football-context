# Football Context · Phase 05

Independent football media and knowledge platform. The working name is configurable. Phase 03 adds the responsive administrative shell, real permission-aware overview, staff/invitation/custom-role management, read-only audit viewer and personal account/security settings on the Phase 02 identity foundation. The public foundation remains an honest empty preview. Phase 04 adds the private editorial CMS, rich editor, revisions, taxonomy/author managers and persistent media library. Phase 05 adds review/approval, immutable public editions, assignments, calendar, notifications and durable publication jobs with a private Docker worker. Football entities, public article pages, integration and production deployment remain later phases. GreenBall360 is separate and untouched.

## Prerequisites

Phase 04 upgrade instructions, environment/storage/backup details and isolated verification commands: [DEPLOYMENT](docs/DEPLOYMENT.md). Implementation and manual testing report: [PHASE_04_REPORT](docs/PHASE_04_REPORT.md). Existing staff credentials remain unchanged; use `http://localhost:3000/admin/articles` and `/admin/media` after the additive migration/seed and Docker rebuild. No default author or article is seeded. Earlier phase descriptions below are historical where superseded by this report.

Docker Desktop running **Linux containers**, Docker Compose, Git and a free loopback port (default 3000). Host Node/npm is not required. Run commands from this repository. Docker commands may need permission to access the engine. Never use production credentials or data here.

## Windows PowerShell setup

```powershell
docker version
docker compose version
docker info --format '{{.OSType}}'
.\scripts\init-env.ps1
docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-identity-env.mjs
docker run --rm --mount "type=bind,source=$PWD,target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-editorial-env.mjs
docker compose config --quiet
docker compose up -d --wait db mailpit
docker compose --profile tools build db-provision identity-tools
docker compose --profile tools run --rm db-provision
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose --profile tools run --rm identity-tools npm run editorial:seed
docker compose up -d --build --wait
docker compose ps
```

The foundation initializer exclusively creates `.env` with two independent random DB passwords and preserves an existing file. The identity initializer adds missing/blank Phase 02 values (auth/proxy/migration secrets) while preserving existing nonempty values and DB credentials. It can upgrade an existing Phase 01 `.env`; it never resets the DB volume. If PowerShell policy blocks the foundation script, use the Docker initializer below. Do not print `.env` or run `docker compose config` without `--quiet`; full output includes secrets. Do not run migrations automatically from app startup.

Default browser URL: **http://localhost:3000**. Health: **http://localhost:3000/api/health**. Robots: **http://localhost:3000/robots.txt**. These URLs are available only once startup succeeds. PostgreSQL has no host port. The app binds to `127.0.0.1`, not the LAN.

Staff login: **http://localhost:3000/admin/login**. Protected entry: **http://localhost:3000/admin**. Local email capture: **http://localhost:8025** (no SMTP host port, no external delivery). No default staff account/password is created.

## Initial owner and staff invitations

After the setup above, use the controlled maintenance CLI. On Windows PowerShell:

```powershell
.\scripts\owner.ps1
```

The script prompts for email, name and a hidden password (14–128 characters), sends JSON only over stdin, and uses the separate migration identity in a disposable tools container. No credential appears in command arguments or logs. If script execution is blocked, use this interactive Docker command, also suitable for Linux:

```sh
docker compose --profile tools run --rm identity-tools node scripts/prompt-owner.mjs
```

Owner bootstrap is transactional and locked; rerunning refuses to replace/recreate the owner. If mail delivery fails after commit, keep the existing owner and request verification at `/admin/verify-email`; do not attempt a new owner or delete data. Open Mailpit, follow the verification link, sign in, add the displayed setup key to your authenticator, save the recovery codes privately, and verify a TOTP. All initial staff roles require MFA before entering the studio. No public bootstrap or registration endpoint exists.

Invite another local staff member using an actual test address and an allowed role, for example in PowerShell:

```powershell
@{ email = 'writer@local.test'; roles = @('writer') } | ConvertTo-Json -Compress | docker compose --profile tools run --rm -T identity-tools npm run staff:invite
```

Linux equivalent: `printf '%s' '{"email":"writer@local.test","roles":["writer"]}' | docker compose --profile tools run --rm -T identity-tools npm run staff:invite`. These are privileged operator commands. The Phase 03 staff/invitation/role interfaces use the protected `/admin/api/staff` API for permission-checked management. Invite tokens are stored hashed and delivered via Mailpit. Invitations expire in 48 hours; acceptance requires email verification. New invitations retire earlier invitations for that email.

To choose another free port, edit `APP_PORT`, `PUBLIC_ORIGIN` and `ADMIN_ORIGIN` together in `.env` (for example 3100 and `http://localhost:3100`), then recreate the app with `docker compose up -d --wait`. `MAILPIT_PORT` configures its loopback dashboard port. Edit `SITE_NAME` to change branding, then recreate the app; plain restart does not reload Compose environment. Password changes on existing PostgreSQL volumes require deliberate role rotation; editing `.env` alone does not change stored DB credentials. Do not delete volumes to resolve configuration errors.

## Linux / Docker initializer

```sh
docker run --rm --mount "type=bind,source=$(pwd),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-env.mjs
docker run --rm --mount "type=bind,source=$(pwd),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-identity-env.mjs
docker run --rm --mount "type=bind,source=$PWD,target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-editorial-env.mjs
docker compose config --quiet
docker compose up -d --wait db mailpit
docker compose --profile tools build db-provision identity-tools
docker compose --profile tools run --rm db-provision
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose --profile tools run --rm identity-tools npm run editorial:seed
docker compose up -d --build --wait
```

PowerShell equivalent initializer:

```powershell
docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-env.mjs
```

Keep `.env` private. Both initializers generate local-only credentials; neither is a production secret management workflow. Restrict the file to your Windows account using normal filesystem permissions. The Node initializer requests mode 0600 on Linux; Windows ACLs are inherited.

## Development with hot reload

```powershell
docker compose -f compose.yaml -f compose.dev.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.dev.yaml logs --tail=100 app
```

Uses the same local DB and a bind-mounted source tree, with named volumes for Linux `node_modules` and development `.next` output. Webpack polling supports Docker Desktop Windows bind mounts; save a source change and reload. Development runs as the image default user to support bind mounts; the standalone runtime runs as non-root `node`. This local development setup is not a VPS deployment specification.

After dependency changes, rebuild and refresh the development dependency volume explicitly with:

```powershell
docker compose -f compose.yaml -f compose.dev.yaml build app
docker compose -f compose.yaml -f compose.dev.yaml run --rm --no-deps app npm ci
docker compose -f compose.yaml -f compose.dev.yaml up -d --wait
```

If Windows file watching is unreliable, use the production-style workflow and rebuild after changes. Do not mount host Windows `node_modules` into Linux containers.

## Tests and production-style build

The development image includes check tooling. Disposable checks below use their own container filesystem, so production builds cannot interfere with a running development server's `.next` volume. Execute sequentially and stop if one fails.

```powershell
docker build --target development -t football-context-checks:local .
docker run --rm football-context-checks:local npm run lint
docker run --rm football-context-checks:local npm run typecheck
docker run --rm football-context-checks:local npm test
docker run --rm football-context-checks:local npm run build
docker compose up -d --build --wait
docker run --rm --network football-context_private football-context-checks:local npm run test:smoke
```

`test:smoke` checks real HTTP, DB health, noindex, empty state, robots and protected/rejected admin entry against `http://app:3000`. Unit tests cover configuration/host/CSRF policy without contacting a database. HTTP outage checks can be reproduced against **this project's DB only**:

```powershell
docker compose stop db
# Expect HTTP 503 with only status and database availability (within about 3 seconds).
curl.exe -i http://localhost:3000/api/health
# Restore immediately; existing data is preserved.
docker compose start db
docker compose up -d --wait
```

For Linux use `curl` instead of `curl.exe`. Avoid this check while performing other work against the local DB.

## Isolated integration and HTTPS browser checks

This separate Compose project has its own DB, Mailpit, app, Caddy and certificate volumes, with no host ports. Do not point it at the development DB. In PowerShell:

```powershell
docker run --rm --mount "type=bind,source=$((Get-Location).Path),target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-identity-env.mjs --test
New-Item -ItemType Directory -Force -Path .test-fixtures,test-results | Out-Null
docker compose --env-file .env.test -f compose.test.yaml up -d --wait db mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools app browser
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run db:provision
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run db:migrate
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node tests/cli/owner.mjs
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm browser
docker compose --env-file .env.test -f compose.test.yaml stop
```

Linux: replace the PowerShell mount expression with `$(pwd)` and directory creation with `mkdir -p .test-fixtures test-results`; the Compose commands are identical. Run sequentially and stop on failure. Before every browser rerun, prepare a fresh invitation with `setup-browser.ts` because the prior one may already be consumed. Test fixtures/secrets are ignored and must stay private.

Integration runs create fresh isolated databases, apply and rerun migrations, and retain them for review without deleting volumes or development data. Browser fixtures are confined to the isolated test DB. Caddy serves `https://public.identity.test` and `https://admin.identity.test` only inside the test network. Chromium trusts that local CA through its container NSS store; Node uses `NODE_EXTRA_CA_CERTS`. No `ignoreHTTPSErrors`, certificate-bypass browser flags or host trust/DNS changes are used. Screenshots are saved in ignored `test-results`; secret-bearing MFA setup/recovery states do not get automatic failure screenshots/traces. Public Phase 01 regressions run alongside authentication, light/dark responsive/axe and real cookie/origin tests. Scores are not WCAG conformance; no Lighthouse score is claimed.

To regenerate the lockfile intentionally, use a disposable Node container with this directory mounted and `npm install --package-lock-only`; review changes before rebuilding. Dependencies and image tags are exact; Node and PostgreSQL are also digest pinned in version-controlled container configuration. Audit results are point-in-time, not a security guarantee.

## Operation and manual review

```powershell
docker compose logs --tail=100 app
docker compose logs --tail=100 db
docker compose stop
docker compose start
docker compose restart app
docker compose up -d --build --wait
```

These preserve the project-scoped `postgres_data` named volume. Do not prune Docker or delete volumes. Do not stop unrelated containers. Production-style and development commands recreate only this project's app. Use the matching `-f compose.yaml -f compose.dev.yaml` flags when operating in development mode.

Manual review: check the preserved public preview, keyboard skip link, purpose anchor, mobile reflow and 404 link. In the staff UI, review light/dark appearance, password visibility, validation, keyboard focus and 200%/400% zoom. Use Mailpit for owner verification, invitations and recovery; verify that an unverified account cannot enter, an invitation cannot be reused, logout removes access and MFA is required. Save recovery codes privately and test one once. The public foundation retains its light appearance; staff appearance is independently controlled. Fonts are bundled with system fallbacks and no remote font requests.

## Boundaries and later work
The application supports explicit `DEPLOYMENT_ENV=local|test|staging|production`, `ADMIN_ROUTING_MODE=path|host`, `PUBLIC_ORIGIN` and `ADMIN_ORIGIN`. Local path mode uses `/admin`; production/staging require distinct HTTPS hosts and host mode. A trusted proxy must preserve the exact approved Host, overwrite forwarded host/protocol/IP headers, remove untrusted forwarding/routing markers and overwrite `X-Internal-Proxy-Key` with the private `TRUSTED_PROXY_TOKEN`. The app validates that token and authority independently, then authenticates/authorizes. Never expose production backend ports or forward this secret to browsers/logs. The narrowly scoped loopback health exception cannot authorize any other endpoint. See [architecture](docs/ARCHITECTURE.md), [security/test gates](docs/SEO_QUALITY.md) and [deployment](docs/DEPLOYMENT.md).


Next.js + strict TypeScript + Tailwind, server-only Drizzle/pg and Better Auth. The bounded pg pool is shared per process. The runtime login cannot create schema/database/roles or modify system roles, permission definitions, setup ledger or existing audit events. The separate migration identity owns identity tables and migrations; bootstrap superuser credentials are confined to DB/provisioning tools. Only owner setup/maintenance tools receive migration credentials; the app does not. Run version-controlled migrations explicitly, including on upgrades; do not use schema push against persistent data. `drizzle.config.ts` and the lockfile support deliberate migration generation.

Better Auth manages scrypt passwords, verification/reset tokens, sessions and TOTP/recovery codes. Staff privileges are loaded from DB on every guarded request; cookie claims are not a permission cache. Sessions expire after 8 hours and refresh after 30 minutes; reset tokens expire after 30 minutes and verification links after 1 hour. Reset, suspension, role changes and administrative revocation invalidate sessions/pending challenges. Sensitive library operations retain fresh-session/password checks. No reader registration, social placeholders, trusted-device MFA bypass or public owner endpoint is exposed. Production cookies use Secure/HttpOnly/SameSite=Lax with a `__Host-` prefix, Path=/ and no Domain; local HTTP cookies use a separate name and `/admin` path. Local shared-origin testing cannot prove host isolation.

Administrative responses have nonce-based script CSP, no-store and noindex, with no public advertising/marketing. The foundation remains noindex globally until a later launch review. HTTPS/proxy behavior is tested locally, not deployed. Production secrets, real SMTP (TLS or required STARTTLS), operational rate-limit tuning/retention, backups, screen-reader review and launch hardening still need their appropriate gates. Mailpit is a local profile only, never a production SMTP service. The identity dashboard is implemented; editorial/media/football modules, worker and integration are not.

See [progress](docs/PROGRESS.md) for **actual** results, [data model](docs/DATA_MODEL.md) for implemented tables, [decisions](docs/DECISIONS.md) for versions/security rationale and the [Phase 03 report](docs/PHASE_03_REPORT.md) for routes, components, commands and acceptance evidence. Phase 04 requires review and a separate explicit task. No deployment, push or external account creation is authorized by these commands.

## Phase 03 workspace and manual review

Existing Phase 02 installations: preserve `.env` and the PostgreSQL volume, then run these commands sequentially. No new dependency, environment variable or long-running service is required.

```powershell
docker compose --profile tools build app identity-tools
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose --profile tools run --rm identity-tools npm run editorial:seed
docker compose up -d --wait
```

Sign in using your existing owner account and MFA. Do not rerun owner bootstrap if an account already exists. Local routes: overview `/admin`, staff `/admin/staff` and `/admin/staff/[id]`, invitations `/admin/invitations`, roles `/admin/roles`, audit `/admin/audit`, personal settings `/admin/account`. These become clean root-relative paths on the configured dedicated HTTPS admin origin. Staff directory/details require `staff.roles`, invitations require `staff.invite`, roles require `roles.manage`, audit requires `audit.read`; overview/account require `studio.access`. Invitations and staff role assignment also require assignment authority under existing services. Writers see only overview/account.

Review the sidebar collapse, group disclosures and mobile drawer with keyboard/Escape/focus return. Change system/light/dark appearance and verify browser persistence. Review at 320/768/1440px and real 200%/400% zoom; automated tests do not replace human review. Use staff GET search/filter/sort/pagination; follow a staff detail link. Confirm sensitive actions before changing a disposable invited account; final-owner/system-role protection must remain intact. In Invitations, create/resend/revoke, follow Mailpit, and verify the previous token is invalid after rotation. Resend gives 48 hours and rotates the hash; accepted/revoked records cannot be resent.

Review protected roles/descriptions/grants/assignments and create a custom role with studio access. Assigned custom roles cannot be deleted; updating one revokes affected staff sessions/challenges. In Account, edit only the display name, inspect your sessions, revoke other sessions, and change password or regenerate recovery codes using a recent sign-in and password. MFA cannot be disabled. Recovery codes are transient; save them privately and close the dialog before capturing screenshots. Email changes are deliberately unavailable. Audit supports name/event search, exact event/date filters and pagination; records cannot be edited/deleted.

The isolated test commands above now include Phase 03 unit/integration/browser coverage. Prepare fresh fixtures before each browser run. Tests are serialized and respect the real shared-IP sign-in window; they do not bypass rate limits. Local smoke tests do not authenticate as your real owner. Never point fixture/setup scripts at the development DB.
# Phase 05 editorial workflow

Phase 05 adds independent review, direct owner publication, immutable public editions, durable PostgreSQL scheduling worker, assignments, calendar and private notifications. Local routes: `/admin/review`, `/admin/tasks`, `/admin/calendar`, `/admin/publishing-jobs`, `/admin/notifications`. Publication establishes eligibility; public article pages remain Phase 07. Phase 06 is not started.

Existing installations must initialize the additive workflow environment, provision the worker role, apply migrations and start the worker. See [deployment commands](docs/DEPLOYMENT.md), [workflow model](docs/DATA_MODEL.md), [implementation report](docs/PHASE_05_REPORT.md) and [progress](docs/PROGRESS.md). Preserve all current Docker volumes and owner credentials.

