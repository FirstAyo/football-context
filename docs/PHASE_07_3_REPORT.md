# Phase 07.3 · Premium article reading experience

Phase 07.3 adds three data-driven layouts on the same canonical article route. The approved public masthead, navigation, theme and footer remain shared. Owner visual acceptance of this checkpoint remains open.

## Local review

- [Standard editorial](http://127.0.0.1:3001/articles/demo-orchard-vale-turns-to-the-loan-market-for-a-keeper)
- [Pre-match analysis](http://127.0.0.1:3001/articles/demo-harbour-athletic-v-westmere-the-space-behind-the-first-press)
- [Post-match analysis](http://127.0.0.1:3001/articles/demo-the-switch-that-freed-meridian-at-kingsport)
- [Evergreen guide](http://127.0.0.1:3001/articles/demo-offside-one-pass-at-a-time)
- [Main development site](http://localhost:3000) uses the same app image and its separate development records.

## Before and after

| View | Before | Desktop after | Phone after |
| --- | --- | --- | --- |
| Standard editorial | [Before](../test-results/phase-07-3/before/standard-1440-light.png) | [Light](../test-results/phase-07-3/after/standard-1440-light.png) | [Dark](../test-results/phase-07-3/after/standard-390-dark.png) |
| Pre-match | [Before](../test-results/phase-07-3/before/pre-1440-light.png) | [Light](../test-results/phase-07-3/after/pre-1440-light.png) | [Light](../test-results/phase-07-3/after/pre-390-light.png) |
| Post-match | [Before](../test-results/phase-07-3/before/post-1440-light.png) | [Dark](../test-results/phase-07-3/after/post-1440-dark.png) | [Dark](../test-results/phase-07-3/after/post-390-dark.png) |
| Evergreen guide | [Before](../test-results/phase-07-3/before/guide-1440-light.png) | [Light](../test-results/phase-07-3/after/guide-1440-light.png) · [Full page](../test-results/phase-07-3/after/guide-1440-light-full.png) | [Dark](../test-results/phase-07-3/after/guide-390-dark.png) |

The references were copied from the supplied attachments into the design package and opened alongside the live screenshots. They are design files under `docs/phase-07-3`. The browser uses the existing demo articles, photos and facts. The three source references show a wider editorial photo, longer match analysis and a more elaborate guide illustration than these published demo records contain. The demo transfer image is an eligible portrait. Its first browser render preserved the complete image, but the 520px treatment and pale-blue surround gave it too much weight. The second pass reduced the portrait height, switched to a neutral surround, and tightened the masthead by omitting an excerpt when it exactly duplicates the authored opening. Authored subtitles and body paragraphs are retained.

Compare the final hierarchy against [standard editorial](phase-07-3/standard-editorial.png), [match analysis](phase-07-3/match-analysis.png), and [evergreen guide](phase-07-3/evergreen-guide.png). Short demo match stories have no TOC because they lack the three qualifying headings. The article centers within the same measure when it has no rail. Guide TOC and series are beside the text on wide screens. The phone presents one column with a native disclosure after the cover. The article includes only the existing editor-supplied images, headings, tables, callouts, sources, and biographies.

## Layout and data decisions

- `/articles/[slug]` remains canonical. The published primary category selects Match Analysis or the four evergreen categories. Other categories use standard editorial unless a publicly eligible published pre- or post-match relationship establishes the analysis presentation. Missing category/relationship falls back to standard editorial. There is no new editor field.
- The masthead shows published author attribution, dates and eligible portraits. Monograms cover missing portraits. Reading estimates use 220 words per minute with a one-minute minimum for nonempty prose. The existing publication digest controls the modified date. Article metadata, Open Graph, Twitter metadata and JSON-LD use the same approved snapshot, absolute URLs and eligible media. Local noindex and historical slug resolution remain active.
- Fixture panels use immutable edition associations and live eligible football records. Type and fixture status are distinct. Date/time is explicitly UTC. Home/away follow stored ordering, including at neutral venues. Postponed or cancelled matches describe the stored time as the listed kickoff. The current model requires a kickoff and has no public score field. The renderer can omit a missing kickoff and shows no invented score. Fixture panels are omitted when the relationship is ineligible.
- Related articles rank eligible editions by the configured variant's relationship priorities, then publication timestamp and edition ID. Analysis uses fixture, team, competition and category. Guides use topic, series, category, competition and team. Standard uses category, team, competition and topic. A maximum of six eligible projections returns in a single query. The standard rail shows up to three matching-category entries. Explicit series and rail items are excluded from duplicate bottom cards.
- Evergreen selects one series by stable ID if several are published. SQL ranks by published editor-supplied order, then edition timestamp and ID. The navigation returns at most two published neighbors on either side, excludes nonpublic editions and links to the full series. It requires a useful published neighbor.
- The public reader and protected preview reuse the existing TipTap validation and allowlisted server renderer. The public reading surface adds labeled keyboard-scrollable table regions and published-snapshot image dimensions and credits. Unknown legacy nodes use escaped readable text when strict rendering fails. A saved compatible heading ID is retained, generated IDs avoid page landmarks, and duplicates gain deterministic suffixes. A heading without a saved ID can acquire a different anchor if its text or duplicate order changes on republication. The private preview remains behind the existing admin layout and authorization, with its private image URLs.
- Article contents, navigation, sources and series links render on the server. Minimal client code adds clipboard feedback, optional native share, active-section state, an unobtrusive progress line and overflow detection. No third-party client dependency or external tracking was added.
- The protected public thumbnail route serves the existing stored WebP derivative with the same authorization, no-store cache policy and content validation as the display route. A single cover gets high fetch priority. Landscape cards and portrait badges use protected derivatives. No storage rewrite, schema change, runtime migration, new dependency, new ad placement or editorial content change was required.

## Changed paths

- Public route and presentation under `src/app/(public)/articles`, including `[slug]/page.tsx`, `reading.tsx`, `reading.css` and `enhancements.tsx`. Updated `actions.tsx`, `archive.tsx` and `stories.tsx` for sharing, author presentation and reusable compact cards.
- `src/app/(public)/media/[id]/display.webp/route.ts` and `thumb.webp/route.ts` share `src/server/editorial/public-media.ts`.
- `src/server/editorial/reading.ts`, `render.ts` and `src/lib/editorial/{content,extensions,reading}.ts` implement bounded reads and safe body presentation.
- `tests/unit/reading.test.ts`, `tests/integration/{editorial,football}.test.ts` and `scripts/demo/review-articles.mjs` carry verification. Reference PNGs, README and project specifications document the new reader.

## Manual review

1. Open the four demo URLs above and compare at 1440px, 390px and 320px. Switch light, dark and system themes using the existing masthead. Confirm the phone shows a readable title, dates, share controls, fixture/context and image without sideways page scrolling.
2. Open **On this page** on the guide, follow a heading, reload its fragment URL, then use Back. Read the table using the keyboard on a narrow screen. Check the credited inline media, sources, series neighbors, author link and related stories.
3. Compare the analysis context with Match Analysis and the named team/competition hubs. Confirm article type stays distinct from scheduled or completed fixture status. Check that the short transfer article has no TOC and that Copy link omits query parameters.
4. Verify the main site remains separately configured. Use a permitted editor account for private preview; use disposable fixtures for publication or permission tests.

## Limitations

The supplied sources cannot demonstrate a real mobile share sheet, a particular screen reader's speech, field performance, an existing media focal point, unpublished drafts on the public site, or a score absent from the data model. The demo's published short articles differ in length and media from the concepts. A controlled browser-only wide-table test exercises horizontal keyboard scrolling while leaving editorial records intact. See the actual results below for coverage and any unverified cases.


## Verification results

| Check | Actual result |
| --- | --- |
| TypeScript language service | TS 5.9.3 examined 224 files with 0 diagnostics, including generated route types |
| Strict typecheck and ESLint | Passed. ESLint ran with a zero-warning budget |
| Unit | 30 passed, 0 failed, including variant, Unicode/deep-link/duplicate heading and reading-time checks |
| Integration | 79 passed, 0 failed. Identity 22, editorial/media 16, workflow 21 and football 20 |
| Production build | Docker webpack build and standalone image assembly passed |
| Compose and migrations | Main and isolated Compose validation passed. Disposable Drizzle generation reported 58 tables and no schema drift. Fresh/repeat migration checks passed in isolated test databases |
| Dependency audit | Lockfile audit reported 0 known vulnerabilities. No dependency changes |
| Main Playwright and smoke | 4 passed. Main smoke verified noindex, skip link, health, unchanged empty state and missing routes. Axe reflow at 320, 768 and 1440px passed |
| Populated demo | 56 viewport/theme cases passed over 320, 390, 768, 1024, 1280, 1440 and 1920px. Zero reported problems, including 16 axe scans over all four examples at 320 and 1440px |
| Demo reader interactions | Verified real page headings, fragment refresh/Back, series links, keyboard table scrolling, no-JavaScript rendering and anchors, canonical URL copying, clipboard fallback, native-share cancellation simulation, robots, structured metadata and protected thumbnail access. Draft, review, schedule and withdrawal rehearsals returned 404 and were absent from feeds |
| Supplemental phone stress | 320px DOM-only long headline and team names fit without document overflow. System dark mode, keyboard menu focus return and reading progress start/middle/end clamping passed |

The Phase 07.1 count of 39 covered workflow and football only. The earlier full count of 76 included identity and editorial/media. Phase 07.3 added one editorial renderer case and two football/series cases. The first Phase 07.3 language-service run caught two invalid fixture types in the new test code. The fixture fields were corrected and the full pipeline passed. No compiler, lint or permission rule was relaxed.

Observed at 1440 × 900 in Chromium. Cover starts at y=358px in standard, y=520px in both analysis examples and y=304px in the guide. The analysis fixture panel spans y=358–502px. Guide prose starts at y=781px. Reading width is 760px. The browser loaded Space Grotesk 700 at approximately 49px for these H1s and Inter 400 at 17.5px for body text. At 390px the reading width is 358px and the guide H1 is 31.2px. The 320px long-club stress fixture preserved the full names and headline. Captures include [the open phone contents](../test-results/phase-07-3/after/guide-open-toc-390.png), [wide table](../test-results/phase-07-3/after/guide-wide-table-390.png), [series navigation](../test-results/phase-07-3/after/guide-series-390.png), [author](../test-results/phase-07-3/after/author-390.png) and [no-image guide](../test-results/phase-07-3/after/no-image-390.png).

One unthrottled local 390px Chromium sample per article measured TTFB 41–105ms, LCP 128–524ms and cumulative layout shift 0–0.0006, with zero cross-origin resource requests. These measurements include local warm-cache effects and are lab observations. The full browser [layout metrics](../test-results/phase-07-3/browser.json) and [performance samples](../test-results/phase-07-3/performance.json) are local evidence.

The demo count remains 59 records, 55 published, four nonpublic, 55 images, five authors, 24 teams, eight competitions, three seasons and 16 fixtures. The main retained one staff account, eight roles, 52 permissions, 12 migrations and 58 tables. Runtime databases and media volumes were left in place. No reinitialization, build-time seed, owner enrollment, or migration ran against either runtime database. Read-only eligibility checks included an unpublished image. Byte-for-byte database and object store comparison was outside the verification performed.

### Reproduction commands

Run from the repository. The test Compose stack is separate from both runtime projects.

```sh
docker compose config --quiet
docker compose --env-file .env.test -f compose.test.yaml --profile checks config --quiet
docker compose build app
docker compose up -d --no-deps --no-build --wait app
docker compose --env-file .env.test -f compose.test.yaml --profile checks up -d --wait db storage mailpit
docker compose --env-file .env.test -f compose.test.yaml --profile checks build tools
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools sh -c 'npm run audit:types && npm run typecheck && npm run lint && npm test && npm run test:integration'
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools npm run db:generate
docker compose --profile tools run --rm --no-deps identity-tools npm run test:smoke
node scripts/demo.mjs check
```

For the populated application, tag the built app image with the already configured demo Compose app image name. Use `.env.demo` and the same existing demo project with `compose.yaml` and `compose.demo.yaml`. Refresh only the `app` service using `up -d --no-deps --no-build --wait app`. Run the demo review harness as `node scripts/demo/review-articles.mjs` in the existing Playwright container, with its network joined to the demo app container, `scripts` mounted read-only at `/app/scripts` and `test-results` mounted at `/app/test-results`. The harness relays port 3001 within that test container to the demo application. Baseline and final views cover all four examples in light and dark mode at 1440 and 390px.

### Publishing regression found during verification

The isolated browser run reached the approved edition and saved its editorial assignment. The assignment advanced the workflow version. The UI left Publish enabled until the detail refresh completed, so a fast confirmation sent the older version and the server correctly rejected it. The publishing panel now tracks the generation of the loaded workflow response and disables its actions until the matching refresh completes. The workflow browser test holds that response, asserts Publish is disabled, releases it and checks that the exact approved edition publishes. These changes are limited to `src/components/editorial/publishing-panel.tsx` and `tests/e2e/workflow.spec.ts`. Server-side authorization, version enforcement, approvals and publication behavior are unchanged.

The phone stress review also found that a wrapped share button could start inside the 16px gutter, and fixture metadata could wrap with a leading separator. The final responsive pass keeps the share control within the gutter and uses spacing between metadata fields on phones.

The live demo matrix uses existing short standard and match editions plus the substantial evergreen edition. Long headline/team widths and wide-table behavior were exercised with browser-only stress changes. TOC selection and edge-case headings were also tested independently of the article variant. The captures cover a first lesson and the integration suite covers unpublished and withdrawn neighbors. A published long-form analysis with a real tactical diagram, an actual date-only fixture, overlapping series memberships, touch devices and native browser zoom still need dedicated evidence. Screenshots reflect existing media and article length. The admin preview keeps its private layout and shares the renderer and validation rules with the reader.

Isolated HTTPS regression command sequence after the test database and storage are healthy:

```sh
docker image tag football-context-app football-context-identity-tests-app
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools npm run db:migrate
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps tools node --conditions=react-server --import tsx scripts/setup-browser.ts
docker compose --env-file .env.test -f compose.test.yaml --profile checks up -d --no-deps --no-build --wait app proxy worker
docker compose --env-file .env.test -f compose.test.yaml --profile checks run --rm --no-deps -v ./tests:/app/tests:ro browser sh scripts/browser-https.sh --grep-invert 'foundation reflows'
```

The three foundation reflow cases use the original main environment because they require the empty state. The isolated HTTPS suite covers the separate public and admin origins with real test certificates, cookies, roles and workflows.

### Final HTTPS and runtime result

The final isolated HTTPS browser rerun passed **16 of 16** in 5.8 minutes. This includes the delayed workflow refresh and immediate publish regression, protected editorial preview and media, football records, login/MFA, owner and writer boundaries, site settings and the public discovery matrix. The separate four-case main browser run also passed. [HTTPS regression log](../test-results/phase-07-3/https-regression.log)

After the phone fixes and publishing-panel correction, the demo harness passed all 56 viewport/theme cases again. Opened the updated desktop and phone screenshots, including the 320px long-title and long-team stress case. The final production image, 224-file diagnostics audit, strict TypeScript, ESLint, all 30 unit tests and main HTTP smoke passed. The 79 integration tests ran before the final presentation and client refresh corrections.

Both runtime services remained healthy on the identical final Docker image. Independent HTTP checks returned 200 for each homepage and health endpoint. The guide returned 200 on the demo and 404 on the empty development site. Only the isolated test services were stopped. Their volumes were retained.
