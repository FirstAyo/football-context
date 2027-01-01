# Local Docker and future VPS

Host editor preparation is documented in [README: VS Code TypeScript setup](../README.md#vs-code-typescript-setup-docker-toolchain). Dependencies and Next.js declarations must be available to the editor as well as to containers. The editor helper exports the locked Linux tools image without connecting to the database, changing volumes or installing host application runtimes. Extract its archive on the host for performance, then generate declarations through Docker. Rebuild the tools image whenever the lockfile changes; the helper rejects a mismatched lockfile. The copied native binaries are not a Windows runtime. No editor setup is needed on the VPS, and no deployment architecture changes follow from this audit.

Current Phase 05 installations: read the **Phase 05 worker operations** section below before invoking Compose. Initialize its additive workflow variables after identity/editorial initialization; provision and migrate before starting the worker. Earlier phase command blocks are retained as historical setup steps.

## Phase 04 editorial/storage upgrade

From the repository, preserve existing `.env`, owner account and volumes. Before Compose can interpolate its new required variables, run the additive initializer through Docker:

```powershell
docker run --rm --mount "type=bind,source=$PWD,target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-editorial-env.mjs
docker compose config --quiet
docker compose --profile tools build identity-tools
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose --profile tools run --rm identity-tools npm run editorial:seed
docker compose --profile local up -d --build --wait
```

Run the existing foundation/identity setup below first on a fresh checkout; add the editorial initializer **after** identity initialization and **before** Compose validation/startup. Shell `$PWD` expands to the working directory in both PowerShell and Linux shells. No destructive reset or volume deletion is needed. Migrations require maintenance credentials; runtime has restricted grants. Seeds create categories/topics only, preserve edited rows and may be rerun. Do not run the initial owner command again against a completed setup.

New configuration (all server-only): `MEDIA_S3_ENDPOINT` (default private `http://storage:3900`; HTTPS for external S3), `MEDIA_S3_REGION=garage`, `MEDIA_S3_BUCKET=editorial-media`, independent generated `MEDIA_S3_ACCESS_KEY`/`MEDIA_S3_SECRET_KEY`, separate `GARAGE_RPC_SECRET`/`GARAGE_ADMIN_TOKEN` and `EDITORIAL_RECOVERY_SECRET`. Upload defaults: `MEDIA_UPLOAD_MAX_BYTES=12582912`, `MEDIA_MAX_PIXELS=25000000`, `MEDIA_MAX_DIMENSION=10000`, `MEDIA_QUOTA_BYTES=1073741824`, `MEDIA_RETAIN_MASTER=false`. Master retention stores a sanitized full-resolution WebP, not raw input; include it in capacity/backup estimates. Secret rotation requires a planned storage-key/recovery policy; do not blindly regenerate credentials against existing volumes.

Garage 2.6.0 runs non-root with its own persistent `media_storage` volume; app key read/write is limited to the private bucket, owner/create-bucket denied. Storage API is private Docker-only; RPC/admin bind to storage loopback. App never receives Garage admin/RPC secrets. No storage administration UI or host port is exposed. Guarded `/admin/api/editorial/storage-health` tests storage separately from the unchanged DB health contract. Single-node development has no redundancy and must not be promoted unchanged to production. Keep the S3 adapter; review redundant topology/provider, TLS, quotas, observability and AGPL notices before VPS launch.

Backup plan: take coordinated PostgreSQL and private-object backups with a documented point in time; protect configs/key material separately with restricted encrypted backups. Use S3-compatible backup tooling or a **stopped-storage** consistent volume copy; never assume a live SQLite/data-directory copy is consistent. Restore into isolated volumes, start pinned Garage, verify bucket/key policy, restore DB, reconcile object references/checksums and test authorized delivery before changing origins. A real disaster recovery drill is still a later operational gate; the Phase 04 restart/hash test verifies persistence only. Never delete existing volumes to simulate recovery.

Isolated verification (existing `.env.test` initialization/provisioning below remains applicable):

```powershell
docker run --rm --mount "type=bind,source=$PWD,target=/app" -w /app node:24.24.0-bookworm-slim node scripts/init-editorial-env.mjs --test
docker compose --env-file .env.test -f compose.test.yaml config --quiet
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools app browser storage
docker compose --env-file .env.test -f compose.test.yaml up -d --wait db mailpit storage
docker compose --env-file .env.test -f compose.test.yaml run --rm tools npm run test:integration
docker compose --env-file .env.test -f compose.test.yaml run --rm tools npm run db:migrate
docker compose --env-file .env.test -f compose.test.yaml run --rm tools npm run editorial:seed
docker compose --env-file .env.test -f compose.test.yaml run --rm tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml up -d --wait app proxy
docker compose --env-file .env.test -f compose.test.yaml run --rm browser
docker compose --env-file .env.test -f compose.test.yaml restart storage
docker compose --env-file .env.test -f compose.test.yaml run --rm tools node --conditions=react-server --import tsx scripts/check-storage-persistence.ts
```

Run `npm run lint`, `npm run typecheck`, `npm test` through `tools`; audit through a disposable Docker image with network access (isolated runtime network intentionally cannot reach npm). `test:integration` creates separate fresh retained databases for identity/editorial suites, applies migrations twice and uses only isolated local mail/storage. Browser fixtures and test media are never inserted into normal development DB. Restart/storage persistence fixture comes from the editorial integration run. Stop only this test project's services without deleting volumes when finished. Full final results/manual UI steps: [PHASE_04_REPORT](PHASE_04_REPORT.md).

## Current phase: local only
User has Docker Desktop on Windows. Use Linux containers, Docker Compose project name `football-context` (working identifier, configurable); do not attach to existing GreenBall360 network/volumes. Phase 1 services: `app` and `db` only. Choose supported pinned Node LTS and PostgreSQL image compatible with dependencies; use durable named DB volume, private network, healthchecks. Publish app to loopback `127.0.0.1:3000` by default; configurable host port e.g. 3100 if occupied. Database need not expose host port; app uses Compose service hostname `db`, not localhost. Local-only credential setup, `.env.example` safe placeholders, `.env` ignored, never reuse production secrets. Docker Desktop running and enough RAM/disk required. Prefer Docker-only workflow, no host Node prerequisite; lockfile generated in correct environment. Windows-friendly bind mounts/named node_modules volumes if hot reload; document fallback/rebuild. No production volume deletion or global prune commands.

Phase 1 Dockerfile supports development and production-style build/run using Next.js standalone output (copy static/public assets correctly), non-root runtime where feasible, `.dockerignore`, reproducible install. Compose health and actual DB connectivity check without exposing credentials/errors. Health endpoint `/api/health` responds 200 when healthy, 503 on DB failure; no secrets. Initial local docs must provide exact start, inspect logs, stop (volumes preserved), rebuild and test commands. Later add worker, local S3-compatible storage, Mailpit and mock GreenBall360 endpoint as needed; avoid installing everything on day one. Test media/backup/email when respective services implemented.

## Dedicated administrative host deployment contract

- Preserve the existing local app/db workflow, loopback publication and persistent volumes. When admin is implemented, default local access stays `http://localhost:3000/admin`; configurable ports must update origins consistently. Local production-style image tests use explicit local deployment settings rather than treating `NODE_ENV=production` as a deployed-host policy.
- Production/staging must configure distinct validated `PUBLIC_ORIGIN` and `ADMIN_ORIGIN`, explicit deployment environment and host routing mode from ARCHITECTURE. No production domain, temporary brand, parent cookie domain or subdomain derivation is hardcoded. Phase 02 `.env.example`/Compose implement these settings; live proxy/host provisioning still requires its deployment phase.
- Choose Nginx or Caddy in the deployment phase. Use separate virtual hosts/site blocks with TLS: public host permits public pages/APIs only; admin host serves clean page paths (root dashboard, `/articles`, etc.) and its auth/private APIs. Map admin external paths once to the internal `/admin` namespace per ARCHITECTURE. Reject unknown hosts, public-host admin/internal aliases, and admin-host `/admin` duplicates. Do not proxy all requests into whichever host happens to match a default server.
- The proxy must remove client-supplied forwarding/routing marker headers and set a controlled external authority/protocol. Document the precise trusted-proxy configuration; the app independently validates it and checks host boundaries before cookies/session operations. Direct access to app containers must be blocked by private Docker networking/firewall. A spoofed Host/Forwarded/X-Forwarded-Host, direct upstream request or internal rewrite path must not bypass the boundary. Local health probes may use an explicitly narrow internal exception for health only, never a global host-validation bypass.
- Keep admin requests, authentication and private responses uncached (`Cache-Control: no-store`); never let shared proxy/CDN caches serve sessions or draft data across hosts. Define separate admin/public header and CSP policies, noindex on all admin responses (including auth/errors), and separate rate-limit budgets for login, MFA, recovery, private mutations and public reads. Use a reliable shared limiter if replicas are later introduced; do not trust a client-supplied IP header as the rate-limit key. Administrative layouts must exclude public ad/marketing scripts.
- Production Better Auth base URL and callbacks point only to approved admin HTTPS destinations. Administrative cookies are Secure, HttpOnly, host-only (no Domain, no cross-subdomain sharing), with reviewed SameSite and prefix/path settings. Production must not include local HTTP exceptions or automatically trust the public origin. Verify cookie issuance, expiry/rotation, logout and MFA/recovery at the proxy boundary, not only through in-process tests.
- Before launch run isolated multi-host HTTPS Compose/proxy smoke tests with test domains/certificates and disposable accounts. Verify both proxy and app denial paths, clean navigation, static assets, auth callbacks, CSRF, independent policies, cookie isolation, noindex and non-public backend ports. No live DNS, publicly trusted certificates, VPS or production proxy deployment is created; local test CA certificates are confined to the isolated test stack.
- Keep routing adapters and security policies per surface so a later authorized deployment split can use separate app images/upstreams without rewriting domain logic. Such a split must explicitly plan credentials, DB/migration ownership, private service interfaces and shared cache/release coordination; it is not a Phase 02 prerequisite or a second service now.

## Phase 02 local operation (implemented)

Local long-running services are app, existing PostgreSQL and Mailpit (`local` profile), with loopback ports 3000 and 8025 by default. PostgreSQL/SMTP have no host port. Ephemeral `db-provision` and `identity-tools` services use the `tools` profile; only provisioning gets bootstrap credentials, and only maintenance/migration tools get the separate migration secret. The application receives neither. Existing named DB volume is preserved and upgraded in place with additive/versioned migrations; do not reinitialize it or assume entrypoint init scripts rerun.

Run the exact setup/migration/owner/invitation commands in README. `scripts/init-identity-env.mjs` adds missing/blank Phase 02 settings to an existing `.env` without replacing nonempty secrets. Owner passwords travel through hidden prompts/stdin, never command arguments. Create no default account. If bootstrap commits but email delivery fails, resend verification rather than recreating an owner. Preserve authentication/encryption secrets with DB backups: changing `BETTER_AUTH_SECRET` blindly invalidates sessions and can make MFA data unreadable. Key rotation needs the selected library's supported versioned-secret procedure and a tested recovery plan before production.

Mailpit is capture only, on the internal network and local profile, with no relay/external delivery. Local/test code rejects an SMTP host other than Mailpit. Production/staging require explicit external SMTP configuration; use SMTP TLS or required STARTTLS and private credentials, never the local capture service. No real recipients, production accounts, DNS or external SMTP have been configured/tested in this phase.

`compose.test.yaml` is a separate project with its own DB/certificate volumes, Mailpit, app and Caddy 2.10.2. It publishes no host ports. Caddy's local CA serves distinct test public/admin HTTPS hosts, overwrites Host/forwarded authority/IP/private transport key, and strips client forwarding markers. Chromium imports only that CA into its container NSS store; Node trusts it through NODE_EXTRA_CA_CERTS. No browser TLS-bypass setting or host trust-store/DNS modification is used. Stop this test stack normally after checks; volumes and isolated test databases are retained, not deleted automatically.

Production host mode validates the exact external authority and private proxy transport key before any admin session work, then applies session/MFA/permission checks. The shared key alone never authenticates a staff account. Keep it secret, overwrite it at the proxy, never log/forward it to clients, and keep backend ports private. The checked-in Caddyfile is an isolated test fixture, not a deployed VPS configuration. Nginx/Caddy production choice, TLS/headers/rate-limit operations, backups and release approval remain later gates.

## Future VPS (do not provision now)
Linux VPS, Docker Engine/Compose, Nginx or Caddy chosen closer to deployment, reverse proxy TLS and private app/db/worker networks. Self-host PostgreSQL and Better Auth; maintained S3-compatible storage (choose concrete implementation before media phase); production SMTP optional external delivery provider. Use pinned image tags/digests, private secrets and non-root app, firewall/SSH hardening, minimal exposed ports, health checks, restart policies, log rotation and monitoring. Resource sizing from load tests and server specs; no fixed VPS assumptions. Independent staging config/DB/volumes/credentials, authenticated staging plus noindex. Versioned migrations explicit with backup and rollback plan, no production schema mutation at startup. Off-server encrypted DB and media backups, retention, test restore; recovery and release runbook. CI checks and builds image, deploy only with explicit authorization; no Vercel/Supabase dependency. Do not copy local test accounts/content into production. Preserve original GreenBall360 deployment untouched.
## Phase 05 worker operations (2026-12-13)

These instructions extend the existing setup; keep all previous database/media volumes and credentials. Initialize the additive workflow variables before invoking Compose on an older checkout:

```powershell
docker run --rm -v .:/app -w /app node:24.24.0-bookworm-slim node scripts/init-workflow-env.mjs
docker run --rm -v .:/app -w /app node:24.24.0-bookworm-slim node scripts/init-workflow-env.mjs --test
docker compose --profile tools build app worker identity-tools db-provision
docker compose --profile tools run --rm db-provision
docker compose --profile tools run --rm identity-tools npm run db:migrate
docker compose --profile tools run --rm identity-tools npm run editorial:seed
docker compose --profile local up -d --wait app worker db storage mailpit
docker compose --profile tools run --rm identity-tools npm run test:smoke
```

`WORKER_DB_USER` and `WORKER_DB_PASSWORD` identify a separate private database role. Never reuse app/migrator/bootstrap credentials. `WORKER_POLL_MS` defaults to 2000 and accepts 500–30000. `EDITORIAL_INDEPENDENT_REVIEW` defaults to true and accepts only true/false. The initializer adds missing values without rotating existing secrets. Keep `.env` and `.env.test` private and ignored. Docker mount syntax above works in current PowerShell and Linux from the project root. No host Node/npm application development is required.

The worker has no published port, auth/proxy/bootstrap/migration secrets or direct public endpoint. It uses nonroot execution, private network, dropped capabilities and a dedicated DB role. Start it after provisioning/migrations/storage readiness. Application container does not execute jobs. Scale only the worker after verifying capacity; PostgreSQL claims/fencing support multiple instances. Polling plus application/storage latency determines normal scheduling precision; this is not a real-time guarantee.

Jobs use three-minute leases, random claim tokens, SKIP LOCKED and five attempts maximum. Retry backoff is 5/10/20/40 seconds before attempts 2–5. Exhausted/permanently ineligible jobs stop. Valid overdue jobs are recovered on restart regardless of lateness. A requester must still be active, verified, MFA-enabled and hold publishing/scheduling grants (plus direct grant for direct approval). Session expiry alone does not revoke a durable schedule. Revoking that authority prevents execution.

Use `/admin/publishing-jobs` locally (clean `/publishing-jobs` on dedicated admin host) to inspect real heartbeat/status/error codes. Open an article for cancel/reschedule/retry with exact version confirmation. Resolve missing/archived author/category/media, rights or revoked staff permissions before retrying. Invalidated approvals require fresh approval/schedule. Do not manually reset job tokens or change public pointers in SQL. Cancellation/rescheduling fences active workers; unpublish/archive cancels pending jobs. Restart with `docker compose restart worker`; logs use sanitized JSON. Health uses a private fresh file written only after a successful DB cycle; UI shows DB heartbeat at page load. Old stopped heartbeat rows are retained for review.

The Compose shutdown grace is 3m30s. SIGTERM stops the next poll and finishes the bounded current operation; a process killed during work recovers after lease expiry. S3 requests have existing bounded timeouts/retries; no external I/O runs under publication locks. Back up the entire database and private media together, including approval/publication history and jobs. Do not delete volumes to recover a schedule. Actual production TLS/proxy/backup/load/security review remains a separate launch gate.

For isolated checks, use `.env.test` with `compose.test.yaml`: build app/worker/tools/browser, start db/mailpit/storage, run tools `node scripts/db-provision.mjs`, `npm run db:migrate`, `npm run editorial:seed`, then start app/proxy/worker. Run tools `npm run test:integration`; it creates fresh retained test databases. Run `node --conditions=react-server --import tsx scripts/setup-browser.ts` once, then the full browser suite without regenerating fixtures during it. Use `docker compose --env-file .env.test -f compose.test.yaml run --rm browser`. Stop test services without `-v` after review. Exact executed evidence is in PHASE_05_REPORT.




## Phase 06 upgrade and local verification

No new service, environment secret or network port is required. Build the existing app/worker/tools, run additive migrations, then maintenance-only `npm run football:seed`, and start the normal local services as shown in README. Keep PostgreSQL/media/Mailpit volumes and owner credentials intact. Migrations 0009/0010 extend app/worker grants without granting schema ownership or definition writes to runtime. The seed is safe to rerun and creates no factual entities. Capture/compare local preservation fingerprints with `scripts/check-football-upgrade.mjs --before` / without the flag around the upgrade; it prints counts only and keeps hashes in ignored fixtures.

Isolated verification uses existing `.env.test` and `compose.test.yaml`: build app/worker/tools/browser; run tools `npm run db:migrate`, `npm run editorial:seed`, `npm run football:seed`; start app/proxy/worker; run tools `npm run test:integration`; run tools `node --conditions=react-server --import tsx scripts/setup-browser.ts` once; run browser suite. Do not rotate invitation fixtures mid-suite. Set `TEST_SUITE=football` on a tools run for a fresh football-only database. Never point isolated tests at the normal database. Exact executed commands/results are in PHASE_06_REPORT.

The production dedicated admin-origin routing, secure host-only session, noindex/private headers and controlled Nginx/Caddy proxy contract remain unchanged. No public football adapter, live external API credentials, provider job, deployment or independent service split is introduced. Before a future split, coordinate migrations, edition/cache invalidation, module packaging and separate runtime credentials deliberately.

## Phase 07 local upgrade
Build app and identity-tools with the tools profile, run identity-tools npm run db:migrate, then refresh the app. Preserve the database and object store. Never run setup-browser against normal data. See PHASE_07_REPORT.md for verification status.


## Phase 07.7 optional indexing and image rollout

Local and demo require an unset or empty `PUBLIC_INDEXING_ORIGIN`. For a separately approved launch, set `DEPLOYMENT_ENV=production`, `ADMIN_ROUTING_MODE=host` and `PUBLIC_INDEXING_ORIGIN` to the exact configured nonlocal `PUBLIC_ORIGIN` with trusted HTTPS and a dedicated administrative origin. Check the actual public HTTP and robots signals before sitemap submission. The isolated test simulation switches exist only for the fixed separated test origins.

Deploy additive migrations before starting the new app and worker. Rehearse the bounded image CLI on isolated storage. Its default mode scans without writing. Only add `--apply` to enqueue eligible normalized assets, then resume using the printed cursor. Existing storage and volume names stay in place. Prior builds can read the migrated data while older administrative writes and workers stay stopped. See the [rollout and rollback evidence](PHASE_07_7_REPORT.md).

## Phase 07.8 local release rehearsal

No migration is needed for this release. In a rollback, stop the older worker and pause the administrative origin before bringing up the previous reader. The isolated rehearsal verifies the previous reader with the current data, and the database-only restore uses a new disposable volume. Production role, key, object-store and disaster-recovery drills remain separate launch gates. Preserve original runtime volumes and compare the stored row and object fingerprints on both sides of a local release. [Phase 07.8 evidence](PHASE_07_8_REPORT.md)
## Phase 08 release checks

The Phase 08 release has no migration, media backfill or seed requirement for existing installations. Build the app and worker once. Exercise the release with a fresh isolated HTTPS Compose project before using the same image pair across main and demo. Verify their configured origins, separate DB and media volumes, stored fingerprints, health and disallow-all robots. Retain the previous image pair for recovery. During a read-only rollback, pause the administrative origin and stop the worker before serving the previous reader. [Phase 08 release evidence](PHASE_08_REPORT.md)
