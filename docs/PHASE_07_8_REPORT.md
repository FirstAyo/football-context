# Football Context Phase 07.8

Accessibility, quality assurance and Phase 07 acceptance review. The Phase 07.8 design package informed the review of interactions and evidence. The existing reader presentation and green Studio shell remain the product design.

## Baseline and evaluation scope

- Checkout baseline is commit `fd6b648`. The existing reader and worker images were `sha256:fe9656e5050a9e685f10f8710094f10f93f08d7c300047af4bb09184ce98dba0` and `sha256:6db750d23eab81a851fa00083a2610de1534ca683b3e86bceb1ea035041242f6`. Main and demo were healthy in their separate projects. Docker reported four CPUs and 8,177,438,720 bytes of memory. [Baseline inventory](../test-results/phase-07-8/before/inventory.log)
- The demo had 59 articles, 55 current public editions, 55 ready media assets, 32 hubs and Website version 1. Main was editorially empty. Each had one staff identity, eight roles, 52 permissions, 61 public tables and 15 applied migrations. Actual retained fallback and rendition bytes were read and hashed. The demo check covered 534 objects totaling 50,750,080 bytes. No retained master objects were recorded. [Main storage](../test-results/phase-07-8/before/media-main.log) · [Demo storage](../test-results/phase-07-8/before/media-demo.log)
- Use demo to sample populated home, Latest page 2, directories and competition hub, Match Analysis, Knowledge Centre, series page 2, search and four article presentations. Use main for actual empty behavior. Use separate isolated HTTPS origins for staff entry, protected editing and publication, MFA, adverse requests and rollback. Public paths and article identity remain `/articles/[slug]`.
- The installed release stack uses Next.js 16.5.1, React 19.3.1, Tiptap 3.35.2, Better Auth 1.7.30, Drizzle 0.45.4, TypeScript 5.9.3, Playwright 1.66.0 and axe Playwright 4.14.1. No application dependency or migration changes were required.

## Remediation

The reader exposes literal visible words to speech control and assistive technologies on brand and author links. Published table-of-contents destinations now accept native fragment focus. The skip link remains visibly available on focus and stays clipped when inactive. Narrow no-script navigation retains its own disclosure. Directory and learning reads overlap independent work to reduce unnecessary waits without introducing a persistent cache. The Website editor shows linked validation, highlighted invalid fields and durable saved feedback after revision refresh.

The existing inline exact-revision review continues to precede the browser's deliberate publish confirmation. It uses the same preview, immutable history and server checks. The review-dialog image was examined for safe focus and readable state. It did not introduce a duplicate confirmation component.

See the [issue register](PHASE_07_8_ISSUES.md) for reproduction and individual evidence. The evaluation is a scoped assessment against [WCAG 2.2](https://www.w3.org/TR/WCAG22/) using representative workflows informed by [WCAG-EM](https://www.w3.org/WAI/test-evaluate/conformance/wcag-em/).

## Accessibility coverage and interpretation

| Criteria | Scope and test method |
| --- | --- |
| 1.1.1, 1.3.1–1.3.3, 1.3.5 | Inspect article image/caption and landmark semantics, single title, filtered and empty states, heading and table structure and named fields. Full evaluation of author-supplied descriptions and human reading order is pending. |
| 1.2.x | No synchronized or standalone media was exercised in the representative fixtures. Applicability of future approved media must be assessed on actual content. |
| 1.4.1–1.4.5, 1.4.10–1.4.13 | Exercise reader themes, linked field errors, proposed color/focus and responsive states, short landscape, text-spacing override and small-viewport reflow. Native text resize and actual zoom remain human gates. |
| 2.1.1–2.1.4, 2.4.1–2.4.7, 2.4.11 | Sample actual keyboard paths through entry, disclosure, drawer and guide, success/error focus, and independently checked Studio actions. Full focus obscuration and character shortcut assessment across all authoring operations requires additional review. |
| 2.2.1, 2.2.2, 2.3.1 | Exercise reduced-motion browser preference and preserve justified interactive authentication limits. No flashing or autosliding content is used in the sampled pages. No exhaustive motion or timeout audit is claimed. |
| 2.5.1–2.5.4, 2.5.7–2.5.8 | Check visible label in name, accessible control minima with axe and actual touch emulation. Existing keyboard ordering alternative is retained. Physical touch and exhaustive pointer cancellation/gesture checks remain pending. |
| 3.1.1–3.1.2, 3.2.1–3.2.4, 3.2.6 | Verify language metadata and consistent shared reader navigation, headings and forms. Local fixtures contain no independently tested multilingual passages or repeated help flows. |
| 3.3.1–3.3.4, 3.3.7–3.3.8, 4.1.2–4.1.3 | Test linked Website errors, saved state, deliberate confirmation and existing password, invitation and MFA flows. No security exception was broadened. Human announcement, password manager and assistive authoring behavior still require review. |

Computed token checks on the solid Website form surface use WCAG relative luminance. The light error token `#9a3629` on `#ffffff` is 7.16:1. The dark error token `#ffa69a` on `#182822` is 8.18:1. The existing three-pixel Studio focus color `#347beb` gives 4.05:1 and 3.79:1 on those respective surfaces. These pairs describe those solid surfaces. Article photography, gradients, native widgets and disabled-control exceptions require their respective state checks.

## Engineering command evidence

Run the release build in the isolated project. The final suite used the repository's existing tooling with the new application image and the unchanged production dependencies.

| Gate | Command and result |
| --- | --- |
| Config and release build | `docker compose config --quiet`, isolated Compose config, then `docker compose --env-file .env.test -p football-context-phase078-verified -f compose.test.yaml -f .test-fixtures/phase-078-verified-compose.yaml --profile checks build app worker`. App and worker passed. Final app `sha256:aaf7dae752de2253433b35997dd93cec759a09eec95b27f04feb0652926f55db`, worker `sha256:4d2dec180e6a6b258ac12adc70b7ff171c4190212cc9d946e60c5cc9ba1bf7ee`. [Final build](../test-results/phase-07-8/after/build-fragment.log) |
| Static and unit | `npm run audit:types`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run db:generate` in the tools service. 267 TypeScript files and zero diagnostics, zero lint warnings, 40 unit results passed, schema drift empty. [Engineering results](../test-results/phase-07-8/after/engineering-fragment.log) |
| Integration | `npm run test:integration` in isolated test databases. All 84 results passed, comprising 22 identity, 16 editorial, 23 workflow and 23 football results. The media scenario verifies the winning worker, full response to Range, stored corruption before validators, fallbacks and the last grant revocation. [Engineering results](../test-results/phase-07-8/after/engineering-fragment.log) |
| Dependency audit | `npm audit --omit=dev --audit-level=moderate` reported zero. The full audit found the moderate development-only minimatch advisory with no lockfile change. [Production audit](../test-results/phase-07-8/after/audit-production.log) · [Full audit](../test-results/phase-07-8/after/audit-full.log) |

The first optimized-build attempt failed on the disabled learning block’s return type. The next build compiled but revealed a strict heading fixture assertion and two browser findings. The old fixture expected a heading without the newly required focus attribute. The browser run found the profile name mismatch and the old error-alert locator. The release update corrected those contracts and kept the assertions. [Issue register](PHASE_07_8_ISSUES.md)

## Isolated HTTPS, SEO and recovery

- Provisioned fresh isolated databases and storage with the existing Compose templates. Applied migrations twice in the rehearsal. Seeded editorial and football definitions and generated disposable invitations in ignored fixtures. After remediation, the intermediate package passed 18 Chromium scenarios in 6.3 minutes and the final reader build passed all 18 in 5.9 minutes. The first package ran 16 of 18 and both affected Website scenarios went green in a targeted rerun. [Final release](../test-results/phase-07-8/after/https-fragment.log) · [Targeted rerun](../test-results/phase-07-8/after/studio-retest.log)
- Ran the actual search HTTP check in three modes on the fixed separated HTTPS origin. Locked mode stayed locked, the mismatched explicit origin failed closed, and the valid isolated launch mode enabled the expected public rules for the sample article. Each parsed 24 sitemap locations and a valid RSS document and tested the source canonical, article graph, filtered search, optimizer denial and the administrative robots response. [Locked](../test-results/phase-07-8/after/search-locked-fragment.log) · [Mismatch](../test-results/phase-07-8/after/search-mismatch-fragment.log) · [Launch](../test-results/phase-07-8/after/search-launch-fragment.log)
- Retained the Phase 07.7 image and ran its reader against the isolated database after the Phase 07.8 checks. The previous app read live content and returned healthy DB status. The worker was stopped and the HTTPS proxy paused the old administrative surface with 503. The public host still denied its direct admin path. [Rollback rehearsal](../test-results/phase-07-8/after/rollback-fragment.log)
- Restored an isolated logical PostgreSQL backup to a separate test volume and compared 7 publication rows and their document fingerprint. The first wrapper hit shell quoting during the comparison; the stdin-script retry confirmed equality. The sample used a bootstrap-owned restore without replaying privileges. It did not exercise an object-store restore or production role/key recovery. [Restore verification](../test-results/phase-07-8/after/recovery-retry.log)

The sample local rendered crawler checks bounded sitemap entries and the first ten eligible clean paging links discoverable in them. It follows their normal same-origin HTML anchors from the homepage, makes no outbound requests and excludes private and media endpoints from traversal. It complements the Studio's newest-200 modeled diagnostic scan. It has no authority to assess unscanned paths, search-engine status or indexing.

## Local runtime and cross-engine Studio

- Main and demo were recreated with the same final reader and worker images. App, worker, PostgreSQL and storage health checks passed in each project. Both returned HTTP 200 from health, a noindex header and disallow-all robots. No migration or reseed ran on either original database. During the intermediate rollout the demo reader started from its verified newly created container while Compose waited for the former worker to exit. The final rollout replaced applications and workers separately. [Final rollout](../test-results/phase-07-8/after/rollout-fragment.log)
- The comparison matched original volume names, migration counts, staff and publication identity, published document and live pointer fingerprints, Website version and both configuration projections, manifest rows and streamed object checksums. Actual normalized and rendition bytes matched for all 534 demo objects. Main remained empty. [Before inventory](../test-results/phase-07-8/before/full-inventory.log) · [After inventory](../test-results/phase-07-8/after/full-inventory.log) · [Byte checks](../test-results/phase-07-8/after/media-demo.log)
- Main foundation smoke and four browser tests passed. The final demo crawl validated 124 sitemap URLs, five clean paginated URLs and 55 article graphs. All 55 article URLs were reachable from the homepage within the sampled link graph. RSS contained 20 entries. The first scan's sole finding was the semantically equivalent root canonical without a final slash, which the final parser handles through absolute URL normalization. [Foundation smoke](../test-results/phase-07-8/after/main-smoke.log) · [Main browser](../test-results/phase-07-8/after/main-browser.log) · [Rendered demo](../test-results/phase-07-8/after/rendered-demo.json)
- The selected Firefox and WebKit Studio workflows ran with the isolated CA, certificate verification intact. The initial Firefox policy configuration failed certificate verification. A temporary Firefox profile with its own NSS store supported invite, MFA, validation, save feedback and review cancellation. WebKit used the disposable Linux container's trust store. Final Firefox passed the one authenticated scenario. Final WebKit passed all four selected cases, including the 320px login themes and endpoint boundaries. The earlier run reused an existing draft name in WebKit, and a later exact text selector failed in both engines because the reviewed cell also contained the visible “After” label. The fixed test uses a new name per run, requires a real save response and checks the entire reviewed cell. [Firefox](../test-results/phase-07-8/after/https-firefox-final.log) · [WebKit](../test-results/phase-07-8/after/https-webkit-final.log)
- Both selected isolated Studio runs were repeated on the fragment-fixed package with matching results. [Final Firefox](../test-results/phase-07-8/after/https-firefox-fragment.log) · [Final WebKit](../test-results/phase-07-8/after/https-webkit-fragment.log)

## Final reader regression and visual review

All 294 established populated Chromium cases passed on the final release. The article runner passed 56 cases and its interaction assertions, directory/discovery passed 112 and Knowledge Centre passed 126. The first article run caught a real fragment reload problem. In the 390px guide probe, the disclosure added 191 pixels and Chromium sometimes retained the prior scroll offset on reload. Closing the disclosure before navigation keeps the native fragment action and the reloaded heading aligned. The final regression asserts heading focus immediately after the click and viewport position before and after reload. [Article](../test-results/phase-07-8/after/regression-articles-fragment.log) · [Discovery](../test-results/phase-07-8/after/regression-discovery-fragment.log) · [Knowledge](../test-results/phase-07-8/after/regression-knowledge-fragment.log)

| Browser engine in Linux Playwright 1.66.0 | Targeted public and read-only login checks | Selected separate HTTPS workflows |
| --- | --- | --- |
| Chromium 160.0.8195.19 | 48 passed. Includes forced-colors skip link. | All 18 isolated scenarios passed. |
| Firefox 162.0 | 47 passed. | One authenticated Website scenario passed. |
| WebKit 27.2 | 47 passed. | Four selected scenarios passed. |

The targeted harness exercised 320px dark, 844×390 short landscape light, 1440px desktop and separate touch, text-spacing and script-disabled cases. All engines reported zero violations in the sampled axe states. Results preserve the 64 rule IDs encountered and four color-contrast checks per engine that axe marked for manual review because of background composition. The [Chromium trace](../test-results/phase-07-8/after/chromium/reader-interactions.zip) records public interactions and read-only login only. No browser engine is treated as evidence of physical iOS Safari or another device. [Chromium evidence](../test-results/phase-07-8/after/chromium/accessibility.json) · [Firefox evidence](../test-results/phase-07-8/after/firefox/accessibility.json) · [WebKit evidence](../test-results/phase-07-8/after/webkit/accessibility.json)

The reader checks cover the automated and keyboard portions of PUB-01 through PUB-14 and PUB-16 where the selected workflow and existing regression exercise them. Isolated tests cover workflows in ADM-01 through ADM-14, with representative authenticated cross-engine emphasis on entry, MFA and Website review. SEC-01 through SEC-04 use the existing permission, origin, escaping and publication tests. SEO-01 through SEO-04 and MED-01 through MED-04 combine isolated checks and the local rendered and byte inventories. Gaps include production services, a wider graph and broader adverse fixture and assistive-technology coverage. PUB-15 and ADM-15 require human evidence.

## Matched Chromium lab measurements

The 07.8 measurement reuses the 07.7 browser harness on the same populated demo and matching Chromium version. Use `EVIDENCE_PHASE=07.8`, `STAGE=before|after` and the actual `IMAGE_ID` with `scripts/demo/measure-release.mjs`, then run `scripts/demo/summarize-release.mjs` with the same evidence phase. Both builds use fresh browser contexts for cold samples and an immediate same-context navigation for warm samples. The desktop profile is 1440×900, DPR 1, 20 ms, 30 Mbps and 1× CPU. The phone profile is 390×844, DPR 2, 90 ms, 5 Mbps and 2× CPU.

| Flagged route, five cold samples per build | Baseline LCP median and range | Final LCP median and range | Baseline to final median TTFB | LCP element |
| --- | --- | --- | --- | --- |
| Pre-match desktop | 324 ms (160–764) | 152 ms (132–196) | 67.4 to 27.6 ms | Cover image, with a heading in some final samples |
| Knowledge Centre phone | 784 ms (368–1,252) | 320 ms (304–324) | 116.9 to 92.3 ms | Text span |
| Competitions phone | 596 ms (336–1,736) | 304 ms (292–320) | 107.3 to 91.6 ms | Descriptive paragraph |

Image bytes for the three flagged routes were identical in both runs at 114,110, 147,350 and 0 respectively. Phone homepage image transfer also remained at 229,395 bytes. The new samples did not reproduce the Phase 07.7 timing increases. The SQL plan for an unfiltered directory projection executed in 0.558 ms once on the final demo and the latest listing projection took 0.293 ms. Those figures are single warmed observations and are neither end-to-end query counts nor isolated measurements of the code changes. Baseline timing variance and shared-machine load limit causal attribution for the observed improvements. [Matched raw tables](PHASE_07_8_PERFORMANCE.md) · [Sample PostgreSQL plans](../test-results/phase-07-8/after/query-plan.log)

The custom harness's observed long-task blocking metric has its own definition. Lighthouse computes lab Total Blocking Time separately. Neither supplies field Core Web Vitals or INP.

All 94 observations per populated build completed. The final run had zero HTTP failures or horizontal overflows. Lighthouse 13.9.1 ran in a disposable local Chromium container, with three cold runs per route per build using its desktop pre-match and default mobile presets. An initial baseline run exceeded its 90-second process budget during concurrent verification. The retry and final run produced all 24 reports. The baseline retry overlapped other checks, while the final run followed the browser suites. The raw reports record real lab TBT and LCP, but contention and warm server state limit causal comparison.

| Lighthouse route | Median LCP before → final | Median TBT before → final | Final TBT range | Final median CLS |
| --- | --- | --- | --- | --- |
| Phone homepage | 2,036 → 1,272 ms | 2,127 → 142 ms | 116–296 ms | 0.018 |
| Desktop pre-match | 365 → 290 ms | 46 → 0 ms | 0–10 ms | 0.002 |
| Phone Knowledge Centre | 733 → 640 ms | 1,081 → 75 ms | 73–88 ms | 0.001 |
| Phone Competitions | 833 → 667 ms | 884 → 201 ms | 173–324 ms | 0.001 |

Phone Competitions remained about 1 ms above the 200 ms median lab target. Its measured LCP element was the description text, dedicated image bytes were zero and the modeled SQL projection completed in under 1 ms on the sampled demo. The timing evidence does not isolate all costs. Reader imagery still uses the existing variants and actual crop/framing. No image quality, privilege or cache rule was relaxed to improve lab numbers. [Baseline Lighthouse](../test-results/phase-07-8/before/lighthouse/summary.json) · [Final Lighthouse](../test-results/phase-07-8/after/lighthouse/summary.json)

## Composed contrast follow-up

The automated color-contrast checks that requested adjudication were sampled against actual browser-rendered backgrounds. The probe temporarily made the text fill transparent in the isolated browser presentation, captured the background beneath visible text rectangles and compared pixel luminance against the computed foreground. No application data or source styles changed. In the two sampled homepage and Match Analysis themes and widths, all 18 sampled text regions met the applicable threshold. The lowest ratio was 8.97:1 on the 320px dark homepage. The other minimums were 10.28:1 on the light desktop homepage and 13.26:1 on the two sampled Match Analysis states. This adjudicates the tested fixture samples. Future editorial photos and altered palettes still require their own review. [Pixel evidence](../test-results/phase-07-8/after/composed-contrast.json)

## Acceptance gate

| Gate | Status | Basis |
| --- | --- | --- |
| Final engineering and regression | Pass | Final build, strict types, lint, 40 unit, 84 integration, 18 isolated Chromium, four foundation, 294 existing reader and 142 targeted cross-engine cases. |
| Automated and keyboard accessibility sample | Pass | Sampled focus, reflow, touch, script-disabled entry, validation and published guide checks. Scoped axe and composed contrast evidence recorded. |
| SEO, media and authentication | Pass | Locked originals, simulated launch and mismatch, rendered inventory, cross-origin authentication and exact publication and media authority within the tested scope. |
| Runtime, storage and rollback | Pass | Both local environments healthy and separate, checked row and object fingerprints matched, isolated read rollback and logical DB restore verified. |
| Lab performance target | Pending | Flagged route medians improved. Phone Competitions Lighthouse TBT median was 201 ms against the 200 ms target, with considerable run variance. Field metrics and full query profiling are unavailable. |
| Full dependency audit | Fail at moderate threshold | One development-only minimatch advisory. The production audit reported zero. |
| Native zoom and physical devices | Pending | No human 200% or 400% native zoom or physical phone check recorded. |
| Screen reader and assisted workflows | Pending | No human AT or password-manager session recorded. |
| Owner visual approval | Pending | The owner checklist awaits an explicit review and decision. |

Phase 07.8 is implemented and ready for manual review. Phase 07 acceptance remains open. No production launch, git push or subsequent phase was performed.

| Concept | Actual paired evidence and comparison |
| --- | --- |
| Keyboard navigation | The same masthead and disclosure are used. Focus remains visible and Escape restores it. The inactive skip link is clipped. [Before](../test-results/phase-07-8/before/chromium/keyboard-disclosure.png) · [After](../test-results/phase-07-8/after/chromium/keyboard-disclosure.png) |
| Mobile reflow | The 320px dark drawer keeps the established layout and button order. The spaced guide remains readable. [Before drawer](../test-results/phase-07-8/before/chromium/menu-320.png) · [After drawer](../test-results/phase-07-8/after/chromium/menu-320.png) · [Guide with spacing](../test-results/phase-07-8/after/chromium/guide-text-spacing.png) |
| Studio form errors | The initial schema message becomes a readable summary with a field link. The invalid field has a programmatic description. [Before](../test-results/phase-07-8/before/website-error-320-dark.png) · [After](../test-results/phase-07-8/after/website-error-320-dark.png) |
| Studio review | Existing inline exact review and native confirmation, with a keyboard-focusable cancel path. [Narrow dark](../test-results/phase-07-8/after/website-review-320-dark.png) · [Desktop light](../test-results/phase-07-8/after/website-review-1440-light.png) |
| QA evidence | The issue register and gate table contain actual results. No runtime QA interface was added. [Issue register](PHASE_07_8_ISSUES.md) |

## Owner handoff

Use the [manual checklist](phase-07-8/OWNER_REVIEW.md) with the [main reader](http://localhost:3000), [populated demo](http://127.0.0.1:3001), [Knowledge Centre](http://127.0.0.1:3001/knowledge) and the [evergreen guide](http://127.0.0.1:3001/articles/demo-offside-one-pass-at-a-time). Use the existing [Studio login](http://localhost:3000/admin/login) and [Website Search settings](http://localhost:3000/admin/site?module=search) for read-only review. Perform publishing, invitations, adverse requests and uploads only in a separate fixture environment. Keep recovery codes, setups, passwords and mail links out of captures.
