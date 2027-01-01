# Football Context Phase 08 — SEO and quality

Phase 08 is a technical audit and targeted gap closure. It preserves the reader and Studio designs, article identity and the existing permission and publication authorities. Phase 07 checklist completion is owner-reported in the Phase 08 authorization. Individual human screen-reader, native browser zoom and physical-device results were not supplied.

## Baseline

- Git `main` began at `d458fc063ff6258415153e20be752b76f5ea8520`. The untracked Phase 08 package was supplied as input. Both original runtimes began healthy on app `sha256:aaf7dae752de2253433b35997dd93cec759a09eec95b27f04feb0652926f55db` and worker `sha256:4d2dec180e6a6b258ac12adc70b7ff171c4190212cc9d946e60c5cc9ba1bf7ee`. The stack runs Next.js 16.5.1, TypeScript 5.9.3, Better Auth 1.7.30, Playwright 1.66 and Docker Node 24.24.0.
- Main had zero editorial articles. Demo had 59 articles, 56 immutable editions, 55 active edition pointers, 32 hubs, 55 ready assets and 53 variant manifests. Main and demo each had one original staff identity, eight roles, 61 public tables and 15 applied migrations. The demo stream verified 534 retained objects totaling 50,750,080 bytes. The main retained object count was zero. [Baseline row counts and fingerprints](../test-results/phase-08/before/)
- The baseline demo rendered inventory checked 124 sitemap paths and five clean paging paths. The bounded same-origin crawl reached 55 article URLs, parsed 55 article graphs and found 20 RSS entries and no issues within its scope. A second baseline HTTP probe found 20, 20 and 15 distinct articles on Latest pages 1–3. [Rendered inventory](../test-results/phase-08/before/rendered-demo.json) · [HTTP samples](../test-results/phase-08/before/http-matrix.json)

## Requirement and evidence ledger

| Requirement | Previous evidence | Phase 08 action and evidence |
| --- | --- | --- |
| Canonical identity, redirects, publication | Phase 07.7 centralized canonicals and emitted immutable edition facts. Phase 07.8 checked publication visibility and actual reader source. | Reused the resolver. Baseline isolated GET and HEAD returned 308 with no-store for A → B and A/B → C directly. The existing body, data store and publication transaction stay authoritative. The save path now verifies slug ownership following a contested reservation insert. [Baseline lifecycle](../test-results/phase-08/before/workflow-http-rerun.log) |
| Sitemap, feed and metadata | Phase 07.7 added XML inventory and the rollout gate. Phase 07.8 ran bounded source and schema checks. | Added the HTML site map, aligned learning metadata and XML eligibility to populated live categories and applied the live article discovery flag to RSS before limiting results. The old isolated build was observed including the publicly accessible noindex edition in RSS. [Route matrix](PHASE_08_ROUTE_MATRIX.md) |
| Deep paging and unavailable responses | Phase 07.8 checked clean paginated paths on demo. | Confirmed real HTTP 404 for ordinary misses, raised empty later learning pages to unavailable and kept normal SSR archive links. Added a synthetic isolated 41-article read regression in addition to the three actual demo pages. |
| Security, publish exactness and privacy | Phase 07.7/07.8 tested isolated HTTPS, protected media, conditional requests, MFA, host boundaries and current editions. | Scoped review and dependency remediation. Baseline full audit had three affected packages, two moderate and one high. Production audit had one high. Both current audits report zero. [Security review](PHASE_08_SECURITY_REVIEW.md) · [Issue register](PHASE_08_ISSUES.md) |
| Accessibility and performance | Phase 07.8 reported 142 targeted public browser cases and measured 12 Lighthouse samples per build. | The new utility uses the existing Reader, heading structure, list styling, focus treatment and native links. The existing 201 ms median lab TBT observation for Competitions is within prior run variance. Human zoom, physical devices and assistive workflows remain separate evidence. |
| Data, environment separation and rollback | Phase 07.8 compared original stores and rehearsed logical DB restore and read rollback. | Main and demo originals have separate unchanged store names at baseline. Phase 08 changes no schema, requires no migration or reseed on the originals and uses a fresh isolated Compose project for editor and security scenarios. |

## Changes

- `src/app/(public)/sitemap/page.tsx` and `src/lib/website.ts` add the server-rendered utility and its vetted Website destination.
- The learning views and published search inventory share the populated education projection. The public RSS feed filters by live discovery intent. Archive navigation generates a clean previous link from page two.
- `src/server/editorial/articles.ts` rejects any cross-article ownership change after a competing slug claim. No new redirect table or migration is introduced.
- Only four transitive package entries change in the lockfile. The host npm trial rewrote unrelated platform-specific records and the first Docker `npm ci` rejected that trial. The final diff keeps exactly the four necessary records and the existing platform metadata.
- The first candidate build found a previous category helper returned a set to the navigation. The correction preserves that interface and exposes full category identities to inventory separately. [Build diagnostics](../test-results/phase-08/after/build.log)
- The first isolated search-mode probe exposed a second category edge case. An empty legacy Transfer News category returned 404 before reaching the existing permanent redirect. The metadata now applies the same alias policy as the page before looking up articles. The dedicated archive retains its empty first page and returns 404 for unavailable later pages.

## Owner review

Use the [main reader](http://localhost:3000), [populated demo](http://127.0.0.1:3001), [site map](http://127.0.0.1:3001/sitemap), [Latest page 2](http://127.0.0.1:3001/latest?page=2), [Knowledge Centre](http://127.0.0.1:3001/knowledge), [robots.txt](http://127.0.0.1:3001/robots.txt), [XML site map](http://127.0.0.1:3001/sitemap.xml) and [RSS](http://127.0.0.1:3001/rss.xml) when running the Phase 08 image. Compare visible heading, canonical, related and share links on the [evergreen guide](http://127.0.0.1:3001/articles/demo-offside-one-pass-at-a-time). Review Website Search and diagnostics in the existing Studio. Use the isolated fixture for any publishing, withdrawal or adverse case. [Owner checklist](phase-08/OWNER_REVIEW.md)

Phase 08 requires its own explicit owner acceptance. Field Web Vitals, human accessibility conformance, complete object-store disaster recovery and real hosting remain outside the verified scope.

## Engineering execution

| Gate | Actual result |
| --- | --- |
| Isolated production build | `docker compose --env-file .env.test -p football-context-phase08-release -f compose.test.yaml -f .test-fixtures/phase-08-release-compose.yaml --profile checks build app worker` succeeded. The app image is `sha256:71904632b0d52919b3d6931fa066b822135bea80a1fbf9390710aecd0e6a1d4a` and the worker image is `sha256:5367390cf20b5c94a34656933c3b4321fa54f0340e5e08a53e3a998c369bbfdf`. The route build emits `/sitemap` and both XML route handlers. [Build](../test-results/phase-08/after/build-release-final.log) |
| Static, unit and schema | In the Docker Node 24 tools service with the release source and tests mounted read-only, `npm run audit:types` checked 268 files with zero diagnostics. `npm run typecheck`, `npm run lint` and `npm run db:generate` passed with zero warnings or drift. `npm test` passed 40 of 40. [Engineering log](../test-results/phase-08/after/engineering-release.log) |
| Isolated integration | `npm run test:integration` passed 86 of 86 results. Identity 22, editorial 16, workflow 25 and football 23. The new regressions verify competing slug claims and retained history, and publish 41 synthetic records through the editorial services. They observe page sizes 20, 20, 1 and 0, see the 41 IDs exactly once, then withdraw the newest record and confirm the third page is empty. [Integration log](../test-results/phase-08/after/engineering-release.log) |
| Final isolated Chromium HTTPS | `sh scripts/browser-https.sh --grep-invert 'foundation reflows'` passed 18 of 18 applicable cases in 13.1 minutes. The new fixture kept the original tests' exact review, MFA, permissions, publication and render assertions. The utility check covered both colour schemes at four widths. The separate three empty-home cases target the empty main fixture. [HTTPS result](../test-results/phase-08/after/https-release-final.log) |
| Runtime search policy | Isolated locked, mismatched opt-in origin and exact-origin simulated launch passed. Each parsed 19 sitemap locations and valid RSS XML. The locked and mismatched cases retained noindex and disallow-all. Simulated launch indexed the intended article while search, empty education and the HTML site map remained excluded. The probes checked 308 for the empty Transfer News alias and 403 for the public-origin direct administrative path. [Locked](../test-results/phase-08/after/search-locked.log) · [Mismatch](../test-results/phase-08/after/search-mismatch.log) · [Launch](../test-results/phase-08/after/search-launch.log) |
| Read-only rollback | In the final isolated project, the prior image served current public records with the worker stopped and the administrative proxy returning 503. Direct public-host Studio access still returned 403. The Phase 08 app and worker were restored and became healthy in the locked configuration. [Rollback](../test-results/phase-08/after/rollback.log) |
| Targeted accessibility | Nine site map cases each passed in Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2. Tested four widths in both themes with axe, no horizontal overflow, native keyboard skip-link focus, and a separate no-script link case per engine. The cross-engine harness used certificate-validated fetches to supply the actual isolated HTTPS responses to each renderer. Native browser HTTPS and authentication are covered by the main Chromium suite. [Cross-engine results](../test-results/phase-08/after/sitemap-a11y-isolated.log) |
| Dependency graph | Node 24 tools installed the lockfile with `npm ci`. The installed dependency tree and `npm audit --audit-level=moderate` and `npm audit --omit=dev --audit-level=moderate` both report zero findings. [Installed graph and audits](../test-results/phase-08/after/dependency-container.log) |

The initial combined wrapper failed before launching npm because PowerShell changed the shell command quoting. It was replaced with a script piped over stdin. The first optimized app build encountered the category helper type regression described above. The corrected contract passed the strict typecheck and the replacement app build. A baseline browser retry with the existing HTTPS certificate setup reached and verified the permanent redirects, then intentionally failed the new noindex RSS assertion against the old build. The corrected release passed that lifecycle step.

The first full candidate invocation executed every spec on the now-populated isolated reader. It passed all 18 applicable cases, and its three empty-foundation homepage assertions failed because they correctly require an empty site. The final suite ran once on a second fresh isolated project with the empty-home cases filtered by their existing title. The new release was rebuilt after correcting the Transfer News alias. Neither the authentication assertions nor the populated reader checks were relaxed. [First 21-case invocation](../test-results/phase-08/after/https-final.log)

The empty-main HTTP smoke passed on its documented public request host, `http://app:3000`. A first invocation aimed at the local administrative-capable hostname, `localhost:3000`. On the original image, GET `/admin` returned the unauthenticated Next shell with a streamed redirect to login, and the direct Website API returned 401. The smoke expects a raw redirect or rejection on its request host, so the first invocation failed its administrative status assertion. The dedicated separated-host boundary and protected API denials are separately tested above. [Public-host smoke](../test-results/phase-08/after/main-smoke.log) · [First invocation](../test-results/phase-08/after/main-smoke-local-admin-probe.log)

## Visual evidence

Opened the baseline 320px dark demo capture and the isolated candidate captures at 320px dark, 768px light and final 1440px light. The baseline displayed the approved reader's unavailable state. The candidate uses the same masthead, footer, typography and focus treatment, with a single utility heading and naturally wrapping linked lists. The isolated fixture shows its separately published institutional page in the Publication group. [Baseline unavailable route](../test-results/phase-08/before/sitemap-320-dark.png) · [Final isolated 320px dark](../test-results/phase-08/after/https-release/reader/sitemap-320-dark.png) · [Final isolated 1440px light](../test-results/phase-08/after/https-release/reader/sitemap-1440-light.png)

## Lighthouse baseline on the unchanged demo

Lighthouse 13.9.1 ran three fresh lab navigations per profile. The pinned Chromium runner used its default mobile profile and the desktop preset for pre-match. The normal app and PostgreSQL processes stayed up between samples. Values below are median (minimum–maximum). TBT is Lighthouse lab Total Blocking Time. The results describe this host and workload.

| Route | LCP ms | TBT ms | CLS | Transfer bytes | Performance |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phone homepage | 2,477 (1,286–2,657) | 837 (530–3,135) | 0.000 | 768,643 | 77 (65–87) |
| Desktop pre-match | 736 (581–896) | 179 (2–516) | 0.002 | 435,281 | 95 (77–100) |
| Phone Knowledge Centre | 689 (656–967) | 330 (315–479) | 0.001 | 491,425 | 93 (88–93) |
| Phone Competitions | 746 (624–1,089) | 528 (239–532) | 0.000 | 263,946 | 87 (86–96) |

The first browser image lacked the harness module. After mounting it, the first navigation returned HTTP 500 while isolated work was still running. Direct retests of both originals returned 200. A repeat after the isolated work completed produced all 12 baseline reports. Accessibility and Best Practices scored 100 for these routes. Local SEO scores ranged from 66 to 69 with indexing deliberately locked. The same Phase 07.8 image produced substantially different TBT from the earlier report, underscoring host and run variability. The Phase 07.8 Competitions observation of 201 ms versus 200 ms remains a minor lab follow-up. No field INP, p75 Web Vitals or causal performance change can be inferred. [Baseline raw reports](../test-results/phase-08/before/lighthouse/) · [Failed sample](../test-results/phase-08/before/lighthouse-http500.json)

## Matched isolated Lighthouse measurements

The baseline and final app each used the same separate HTTPS database, fixture content and Chromium runner. The administrative proxy and worker were paused during the sampled comparison. There were three fresh navigations per route and image. The previous image has no HTML site map, so that utility has three candidate-only samples. Transfer is for the recorded page load rather than a typical production session.

| Profile | LCP before → after, ms | TBT before → after, ms | Median CLS before → after | Median transfer before → after | Median performance before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phone home | 905 (792–1,061) → 948 (920–967) | 209 (75–429) → 249 (181–360) | .020 → .020 | 278,657 → 278,652 | 97 → 95 |
| Desktop Latest | 270 (257–274) → 245 (229–300) | 0 (0–310) → 0 (0–0) | .002 → .002 | 300,558 → 300,558 | 100 → 100 |
| Phone Competitions | 777 (768–806) → 842 (814–884) | 249 (75–261) → 537 (243–885) | .000 → .000 | 253,799 → 253,801 | 95 → 87 |
| Phone site map | 912 (874–978) after | 206 (46–215) after | .000 after | 250,755 after | 97 after |

Isolated Competitions had materially higher sampled TBT and almost identical transfer. Its LCP changed by 65 ms. The audit leaves this as a lab finding rather than attributing it to the release. The unchanged original image also showed higher TBT than the Phase 07.8 report. This synthetic fixture lacks the demo's full content and photo mix. [Before](../test-results/phase-08/isolated-lighthouse/before/summary.json) · [After](../test-results/phase-08/isolated-lighthouse/after/summary.json)

## Local release

The first combined approval request was rejected because it bundled verification with restarts of the original local services. The isolated checks and original read-only fingerprint comparison finished separately. Approval review then allowed the explicit app and worker replacement using the tested local image IDs and Compose's `--no-deps --no-build` flags.

During the first startup, the new main worker reported an unavailable dependency. Inspection found both projects' existing PostgreSQL and media containers stopped with their original mounts intact. They and the existing local mail containers were started in place. The main runtime recovered and the demo app and worker were refreshed individually. Both originals now use the final image pair. Their app, worker, DB, storage and mail health checks passed. Both public origins returned 200 for health, robots and the HTML site map, with disallow-all robots and a noindex site map. [Release and mount evidence](../test-results/phase-08/after/local-release.log)

The before/after row and byte checks matched for both originals. This covers the original staff and account fingerprints, editorial records and immutable editions, current publication pointers, live Website settings, football records, media records and manifests. The demo had the same 534 objects and 50,750,080 bytes. Main's empty inventory stayed empty. Compose retained separate original PostgreSQL, media and mail volumes. [Baseline evidence](../test-results/phase-08/before/) · [Final comparisons](../test-results/phase-08/after/)

The final main foundation smoke and all four Chromium cases passed. The populated demo passed all 294 established browser cases with the final images, comprising 56 article and reader interaction cases, 112 discovery cases and 126 Knowledge Centre cases. The demo HTTP inventory covered 124 XML URLs and five paging URLs, found all 55 articles within the scoped crawl, parsed 55 article graphs and reported 20 RSS items. [Main browser](../test-results/phase-08/after/main-browser.log) · [Articles](../test-results/phase-08/after/review-articles.log) · [Discovery](../test-results/phase-08/after/review-discovery.log) · [Knowledge](../test-results/phase-08/after/review-knowledge.log) · [Rendered inventory](../test-results/phase-08/after/rendered-demo.json)

The published-reader accessibility regression passed 142 cases with zero reported violations: 48 Chromium, 47 Firefox and 47 WebKit. The final site map also passed nine cases per engine on the actual demo. Keyboard captures show the visible landmark focus after activating the skip link. Opened the final 320px dark and 1440px light captures and confirmed that resource groups wrap on mobile and keep the approved reader shell. [Chromium](../test-results/phase-08/after/accessibility-chromium.log) · [Firefox](../test-results/phase-08/after/accessibility-firefox.log) · [WebKit](../test-results/phase-08/after/accessibility-webkit.log) · [Site map results](../test-results/phase-08/after/sitemap-a11y.log) · [Mobile screenshot](../test-results/phase-08/after/sitemap/chromium-320-dark.png) · [Desktop screenshot](../test-results/phase-08/after/sitemap/chromium-1440-light.png)

The first final rendered crawl failed an old harness assumption that every sitemap must be populated. The empty main correctly emitted a valid empty `urlset`. The QA-only fix requires valid XML roots, permits emptiness on main and still requires a nonempty demo inventory. ESLint passed on the changed script. Both origins passed the focused rerun and the direct HTTP matrix recorded 51 responses with no server errors. [Main retry](../test-results/phase-08/after/football-context-crawl-retest.log) · [Demo retry](../test-results/phase-08/after/reader-demo-70641c72dc75-crawl-retest.log)

## Final demo Lighthouse

All 12 final measurements completed on the promoted demo. Same content, Lighthouse version, Chromium and route profiles as the earlier demo baseline. The host resumed between sessions and the final app had restarted. These observations compare deployment behavior under the tested conditions and retain the host-time limitation. Values are median (minimum–maximum).

| Route | Final LCP ms | Final TBT ms | Final median CLS | Final median transfer bytes | Final performance |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phone homepage | 2,028 (1,298–2,311) | 409 (233–535) | .000 | 768,655 | 89 (85–96) |
| Desktop pre-match | 337 (321–444) | 10 (0–13) | .002 | 435,288 | 100 (100–100) |
| Phone Knowledge Centre | 638 (628–948) | 117 (95–448) | .001 | 491,435 | 99 (89–99) |
| Phone Competitions | 872 (623–997) | 565 (226–836) | .000 | 263,951 | 86 (80–96) |

Phone Competitions differed by 126 ms median LCP and 37 ms median TBT from the phase's unchanged-image demo baseline. Both ranges overlap. Retain the lab follow-up and the separate isolated results. No code change was made solely to move small-sample scores. [Final demo reports](../test-results/phase-08/after/lighthouse/)

## PERF-02 follow-up — mobile Competitions

The reported 249 → 537 ms median TBT increase did not recur. The follow-up measured nine valid runs per image on the same seeded HTTPS fixture and route, using the same Caddy proxy, Lighthouse 13.9.1 and Chromium 160.0.8195.19. Each block started a fresh app container, ran three unmeasured successful page requests and then three Lighthouse runs with fresh Chromium profiles. The order was baseline, current, current, baseline, baseline, current. The worker and Studio were paused during measurements. Each run used the same 412×823 mobile viewport, DPR 1.75, simulated 150 ms RTT, approximately 1.6 Mbps throughput and 4× CPU slowdown. Values are median (minimum–maximum).

| Image | Runs | Lighthouse performance | TBT | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phase 07.8 baseline | 9 | 70 (64–98) | 2,681 ms (180–8,250) | 1,261 ms (810–2,036) | 0 |
| Phase 08 release | 9 | 94 (73–99) | 276 ms (99–1,678) | 796 ms (783–954) | 0 |

The current score and TBT medians missed the 95 and 200 ms targets. Three of nine current runs met both targets. The added pair's medians were 315 ms TBT for baseline and 121 ms for current. All completed samples are retained. The Lighthouse machine benchmark index varied from 277 to 960 for baseline and 241 to 1,773 for current. That imbalance limits causal comparison even with identical benchmark settings. The current image alone ranged from 99 to 1,678 ms TBT. The follow-up cannot establish a speedup or a field responsiveness gain.

All 18 reports requested the same seven content-hashed JavaScript files. Median script transfer was 147,821 bytes before and 147,824 bytes after. Each run made four script-initiated same-origin RSC prefetches for home and search. The DevTools logs showed a route-tree request and a subsequent prefetch for each path on both images. The longest script tasks were typically in the same shared framework chunks. Renderer layout events overlapped at 7–9 before and 8–11 after. The production traces had no separate hydration-duration marker, so the script and layout totals cannot isolate hydration. The directory sends its results and filter form in server HTML. The shared masthead still provides the responsive navigation and theme interactions. A separate mobile probe verified the same eight cards and native search with JavaScript enabled or disabled. The no-script probe made zero initial RSC requests.

The evidence did not identify a Phase 08 code regression. The follow-up is documentation-only and retains the existing reader, prefetch and hydration behavior. The 276 ms all-run median remains a lab follow-up. TBT is a Lighthouse lab result. The study does not measure field INP. [Run summary and saved traces](../test-results/phase-08/perf-02/)

The focused 390px mobile test passed with JavaScript on and off. It confirmed the canonical, noindex, no horizontal overflow, eight visible cards, working native search and no page errors. The JavaScript case also passed its axe sample and keyboard skip-link check. The existing discovery suite passed all 112 viewport and theme cases and its directory and reader interactions. Both original apps and workers remain healthy on their shared Phase 08 images. Both Competitions pages and health endpoints returned 200, robots disallowed all crawling, and the original DB and media fingerprints matched the Phase 08 release evidence, including all 534 demo media objects. The original volume names remain separate. [Mobile checks](../test-results/phase-08/perf-02/mobile-regression.log) · [Discovery suite](../test-results/phase-08/perf-02/discovery.log) · [Local health and mounts](../test-results/phase-08/perf-02/health.log)

## Acceptance status

| Gate | Status |
| --- | --- |
| G01–G03 engineering, isolated HTTPS and browser regressions | Passed. The original 294 reader and 142 cross-engine cases were rerun on the final image. Current authenticated Studio coverage is Chromium. The selected Phase 07.8 Firefox/WebKit Studio runs are inherited evidence. |
| G04 performance | Measured. Local and isolated comparisons are recorded with ranges. Competitions TBT variability remains open as a lab follow-up. |
| G05 human and owner review | Pending. Review the new site map with Tab, Enter on the skip link and the normal links. Check the layout with native zoom and assistive technology when available. The checklist and current local URLs appear above. |
| G06 local release, preservation and safe rollback | Passed. Final images are shared, original stores are separate, both local readers are healthy and locked, and rollback was rehearsed in the isolated stack. |
| G07 search and scoped security | Verified within the samples. XML scale evidence consists of a small partition threshold and XML serializer exercised in integration, an actual unknown shard, and the observed inventories. A dataset large enough to serve multiple real HTTP shards, an exact equal-timestamp fixture, field telemetry and full object-store restore remain outside the executed samples. |
| G08 owner acceptance | Pending. Phase 08 implementation and local release checks are complete. Phase 09 requires explicit acceptance and separate authorization. |
