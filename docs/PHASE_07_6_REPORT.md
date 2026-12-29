# Phase 07.6 — Website customization

## Baseline and scope

The old Website editor at `/admin/site` wrote settings directly to a single public row after a client text summary. It provided fixed ordered links and homepage sections, three palette choices and six plain-text institutional pages. The new workspace retains the same route, authenticated studio shell and `owners.manage` permission. In dedicated-origin mode it uses `/site` on the administrative host. The eight supplied PNGs are concepts, and were opened before implementation. The existing public demo and legacy authenticated isolated editor were captured before rollout.

## Data and authorization

Migration `0012_gifted_blacklash.sql` adds `editorial_website_draft`, `editorial_website_edition` and the nullable presentation column on the existing live row. The migration records a first immutable website edition for an existing configured row, excluding institutional text. The old baseline settings JSON and version remain intact and null presentation means inherited rendering. The main instance starts without a public row and continues to derive existing defaults from its configured name. Its virtual version zero is captured on the first publish transaction. The migrator grants runtime SELECT/INSERT on immutable editions and keeps the worker outside the new tables.

Website and institutional pages have separate draft scopes and monotonic revision counters. A request reads live and draft consistently, then requires the exact expected draft revision for mutation. Website publication additionally requires the reviewed live version. The transaction rechecks current privilege and MFA session through the existing editorial lock, validates current references, inserts the immutable edition, changes live state and inserts bounded audit metadata. Two requests with the same revision cannot both publish. Restore copies a prior edition into the draft. Discard clears only the draft payload. Page actions preserve website version and never follow from website publication. The retained legacy row still holds effective institutional text for compatibility, but website drafts and history never contain page bodies. Legacy POST payloads no longer publish.

The additive upgrade and migration repeat were rehearsed against an isolated prior schema holding a valid custom name, tagline, homepage setting and institutional page. The original config was byte-equivalent as parsed JSON and history was initialized exactly once. The prior app image reads the original settings format during a rollback. Preserve the additive schema and block writes through the old editor. [Upgrade rehearsal](../test-results/phase-07-6/upgrade.log)

The rollback image was started against an already migrated isolated database. Its homepage and health endpoints returned 200 and the database check returned available. This rehearsal covered read compatibility. Running the old settings editor would bypass the new draft workflow, so keep the administrative origin offline during an application rollback and preserve the migrated schema and its editions. [Rollback rehearsal](../test-results/phase-07-6/rollback-retry.log)

## Settings and reader effects

| Module | Configuration and effect |
| --- | --- |
| Branding | Publication name/tagline/description, preset accent, and logo/favicon drawn from ready already-public raster media. Public logo and icon delivery still uses the protected media service, and favicon requires a square raster. Default wordmark and shared theme remain. |
| Navigation | Inherited settings or a custom ordered two-level menu. Public route allowlist and approved article/topic/series/competition/team targets. Custom menu may be empty. Add, move, nest, unnest and remove are independent of editorial publication. |
| Homepage | Supported unique modules with order, visibility, title, limit, compatible layouts and explicit inherited, automatic, manual-only or manual-plus-automatic selection. Article sources respect the chosen module's existing category. The educational band has its own Knowledge Centre settings. |
| Knowledge Centre | Landing title and intro, ordered category links, three configurable discovery modules, eligible guide/topic/series selections. Inherit preserves the prior Football Explained picks. Article renditions, category archives and series order remain authoritative. |
| Directories and presentation | Optional eligible team/competition highlights above unfiltered results. Leagues accepts domestic league highlights only. Archive story cards can use the existing grid or compact list, and the article related section can use compact rows. Individual article types and canonical URLs are preserved. |
| Footer | Description, inherited or custom link groups, and explicit validated HTTPS social profile links. Existing legal utility links, RSS and Back to top remain. |
| Pages | Six existing canonical plain-text institutional pages. Edit, save, preview, publish and withdraw independently. Linking never publishes content. Unknown page keys, reserved routes and active links to unpublished pages are rejected. |
| Changes | Version summary, named selections, saved draft checks, exact publish, discard, paged version history and restore as draft. |

The authenticated preview routes reuse server-rendered public components with explicit settings, use a protected same-origin frame for phone widths, and include a full preview tab. They publish no public token or query override. Preview navigation is intentionally inert, and preview assets are routed through an owner-guarded admin derivative endpoint which still calls the existing public eligibility gate. Private media, arbitrary external destinations, unrestricted fonts/colors and freeform CMS HTML are outside this implementation. The available institutional editor remains plain text. No database reset, live reseed or change to domain configuration is required.

## Local review

Use [main Website settings](http://localhost:3000/admin/site) or [demo Website settings](http://127.0.0.1:3001/admin/site) with your authorized staff account. Review the public [demo](http://127.0.0.1:3001) and [main](http://localhost:3000). Use an isolated site for trial edits if you want to preserve the demo as a reference.

1. Choose Branding, change a tagline and **Save draft**. Open Preview and choose the saved draft. Switch phone and appearance settings, or open the full preview. The public homepage continues to show the live config.
2. Edit the header, homepage, Knowledge Centre, directory highlights or footer in their own module and save. For an inherited section, select its **Customize** action first. Use the arrows to reorder and the search picker to select eligible content. Review the consolidated draft in Changes and confirm **Publish changes** only when intended. Compare the public page on a new request.
3. Choose **Restore as draft** for an earlier website edition and preview it. Publication is a second action.
4. On Institutional pages, select a destination, edit its title and text, and save its page draft. Choose **Preview saved settings** and **Saved draft** to review it. Use the separate page action to publish or withdraw. Only a published page can be selected as a live destination.

Phase 07.6 does not introduce remote media providers, advertising, GreenBall360 integration, new public article routes or deployment changes.


## Changed paths

- Settings persistence uses `src/lib/website.ts`, `src/server/website.ts`, `src/server/website-targets.ts`, `src/server/publication-settings.ts` and `src/server/editorial/schema.ts`. Migration files include `drizzle/0012_gifted_blacklash.sql`, its snapshot and journal, `scripts/migrate.ts` and `scripts/check-website-upgrade.mjs`.
- The studio changes cover `src/app/admin/site/`, `src/app/admin/api/site/route.ts`, `src/app/admin/media/[id]/[file]/route.ts` and `src/proxy.ts`.
- Reader changes include shared home, article, archive, directory, institution, learning and layout components under `src/app/(public)/`, plus eligible projections in `src/server/editorial/{knowledge,published}.ts` and `src/server/football/published.ts`.
- Verification changes cover `tests/unit/website.test.ts`, `tests/integration/{identity,workflow}.test.ts`, `tests/e2e/workspace.spec.ts`, `scripts/setup-browser.ts` and `scripts/demo/review-articles.mjs`. Dependencies and the lockfile are unchanged.

## Runtime preservation

Before and after inventories matched for PostgreSQL and media volume names, 8 roles, 52 permissions and one staff account in each environment. The demo retained 59 articles, 55 live editions, 55 media records and 32 football records. Its live configuration stayed at version 1 with checksum `adec5422b100a6e164ab99714b3011bd`. The publication identity fingerprints matched before and after. The main site still had no live settings row, articles, media or football records. Only the anticipated table count changed from 58 to 60. No runtime editorial seeds or test accounts were used.

Both /api/health endpoints returned healthy with database available. Both apps use image `sha256:48de76d80866cd9bcd457be9579a551295097b18a7a072ae7379e35edbfce013`. The same demo guide route returned 200 in demo and 404 in main. Anonymous local Website and Preview pages contained a streaming login redirect with no owner fields and the Website API returned 401. The robots rules disallow crawling locally. Main and demo original live-row dumps are retained in ignored local storage. The prior app image was kept for a compatible read rollback. [Final health and image IDs](../test-results/phase-07-6/final-health.log)

The first 20 paired public PNGs were byte-identical at 390 and 1440 px for home, Knowledge Centre, teams, competitions and the institutional 404 in both environments. On the visual rebuild, 19 of 20 pairs were byte-identical. The main desktop Teams capture also matched visually when reopened, and the recorded main browser response manifests remained byte-identical. The demo guide rendered at 390 and 1440 without horizontal overflow. The last build added the administrative hydration guard. [Baseline captures](../test-results/phase-07-6/before) [Public captures](../test-results/phase-07-6/after) [Guide](http://127.0.0.1:3001/articles/demo-offside-one-pass-at-a-time)

## Engineering verification

| Check | Result |
| --- | --- |
| Docker production build | Passed, including standalone image assembly. |
| `npm run audit:types`, `npm run typecheck`, `npm run lint` | Passed. 251 TypeScript files, zero language-service diagnostics and zero ESLint warnings. The earlier run flagged a deprecated unload property and two ESLint violations, which were corrected. |
| `npm test` | 37 passed. |
| `npm run db:generate` and isolated fresh/repeat application | Passed with no drift. The first run expected 58 tables. Updated the count to 60 and added coverage for the append-only runtime grants. |
| `npm run test:integration` | 83 passed. Identity 22, editorial and media 16, workflow 22, football 23. The Website scenario covers stale writes, concurrent revision handling, separate page publication, restore as draft and invalid reference rejection. |
| `node scripts/check-website-upgrade.mjs` | Passed against prior schema. Preserved legacy settings and independent institutional text, backfilled one edition and created no draft. Repeat had no effect. |
| `docker compose config --quiet` | Main and isolated definitions validated. |
| `npm audit` | 0 reported vulnerabilities. |
| Main smoke and foundation browser tests | Smoke passed and 4 browser cases passed, including axe at 320, 768 and 1440 px. |

[Release engineering log](../test-results/phase-07-6/engineering-release.log) [Schema drift check](../test-results/phase-07-6/engineering-latest.log) [Final Docker build](../test-results/phase-07-6/build-contrast.log) [Main browser log](../test-results/phase-07-6/main-foundation.log)

### Repeatable commands

Run the following from the Football Context checkout with the existing local test environment setup documented in DEPLOYMENT. Use a fresh Compose project name and isolated fixture bind for mutations. Use the runtime URLs for inspection only.

```powershell
docker compose build app
docker compose config --quiet
docker compose --env-file .env.test -p football-context-076-check -f compose.test.yaml --profile checks config --quiet
docker compose --env-file .env.test -p football-context-076-check -f compose.test.yaml --profile checks build tools browser
docker compose --env-file .env.test -p football-context-076-check -f compose.test.yaml --profile checks up -d db storage mailpit
docker compose --env-file .env.test -p football-context-076-check -f compose.test.yaml --profile checks run --rm --no-deps tools sh -lc 'npm run db:provision && npm run db:migrate && npm run editorial:seed && npm run football:seed'
docker compose --env-file .env.test -p football-context-076-check -f compose.test.yaml --profile checks run --rm tools sh -lc 'npm run audit:types && npm run typecheck && npm run lint && npm test && npm run db:generate && npm run test:integration'
```

Use the separated-origin setup commands in the [Phase 07.5 report](PHASE_07_5_REPORT.md) with the same isolated Compose project and its dedicated fixture bind for both tools and browser. Seed editorial and football definitions in that instance before preparing its browser accounts.

### Public browser regression and palette checks

The read-only demo checks covered 112 directory and analysis cases and 126 Knowledge Centre cases. The first 56-case article matrix completed its viewport checks, then stopped at a selector that assumed the old archive card heading structure. The corrected harness selects the canonical article link. The rerun passed all 56 cases and completed the article interaction checks for sharing, canonical metadata, JSON-LD, feeds, nonpublic slugs and protected derivatives. [Discovery log](../test-results/phase-07-6/regression-discovery/run.log) [Knowledge log](../test-results/phase-07-6/regression-knowledge/run.log) [Article rerun](../test-results/phase-07-6/regression-reader-rerun/run.log)

The approved blue, indigo and green accent tokens have contrast ratios of 5.87:1, 7.90:1 and 5.48:1 respectively on white, and 5.23:1, 7.05:1 and 4.89:1 on the light education tint. Dark and system-dark retain the existing shared light-blue companion color, at 8.97:1 on dark paper, 8.01:1 on the dark card surface and 6.88:1 on the dark education tint. These ratios cover the focus ring and link token on those specified backgrounds.

## Visual review

The supplied reference images were opened before implementation. I compared the old settings form and the rendered studio panels with the concept hierarchy. The implementation retains the green-accent studio and existing sidebar. Website has an in-content module bar, direct links to the eight panels, and visible live and draft state. The tab bar and actions wrap on phones. Preview uses a single live rendering with theme and size controls, so configuration is inspectable without duplicating the reader and its data.

| Concept | Actual layout |
| --- | --- |
| Branding | Identity and approved media controls are grouped first. A finite palette follows. The actual protected reader is available beside the form and in a full tab. |
| Navigation | Native disclosures group editable nodes in tree order. Parent and position actions replace the concept's drag-first rows. |
| Homepage | Section disclosures group visibility, ordering, layout and source. Existing reader modules constrain available choices. |
| Knowledge curation | Category links and three discovery modules remain distinct. The existing landing provides the preview. |
| Directories and presentation | Real entity pickers and two supported layout refinements replace the concept's additional presets. |
| Footer | Publication summary, orderable groups and allowable social profiles have separate controls. |
| Institutional pages | A searchable six-item list shows publication status. The selected page retains the validated plain-text editor and its own draft and publish controls. |
| Review and publish | The reviewed values appear as Before and After, followed by validation and clear publish and discard actions. Immutable versions appear separately. |

The first authenticated preview screenshot exposed preview labels and selects squeezed into a short line beside the device actions. I gave the selectors a usable minimum width and moved the actions to a separate row. The preview tests now wait for the actual reader masthead as well as the expected revision before capture. Photos, layout and content in the screenshots come from the actual environment.

The rebuilt preview was opened and checked at desktop and phone widths. All three selectors now have readable labels and values on desktop. The dark phone frame shows the actual draft reader masthead and published article cards at its native viewport width. For a full desktop reader layout, use **Open full preview**. [Rebuilt preview panel](../test-results/phase-07-6/after/preview-desktop-light.png) [Dark phone preview](../test-results/phase-07-6/after/preview-mobile-dark.png) [Full desktop preview](../test-results/phase-07-6/after/preview-full-desktop-dark.png)

[Legacy desktop settings](../test-results/phase-07-6/before/admin-site-1440.png) [Legacy mobile settings](../test-results/phase-07-6/before/admin-site-390.png) [Desktop Branding](../test-results/phase-07-6/after/branding-1440-dark.png) [Mobile Navigation](../test-results/phase-07-6/after/navigation-390-dark.png) [Desktop directory settings](../test-results/phase-07-6/after/directories-1440-dark.png) [Mobile review](../test-results/phase-07-6/after/changes-390-dark.png)

The 12 isolated published captures show home, Knowledge Centre, teams, About, Latest and a canonical article at 390 and 1440 px. They show the changed Knowledge Centre heading, shared footer, enabled header links, compact archive rows and the separately published About page. [Mobile Knowledge Centre](../test-results/phase-07-6/after/custom-knowledge-390.png) [Compact archive](../test-results/phase-07-6/after/custom-latest-390.png) [Desktop About](../test-results/phase-07-6/after/custom-about-1440.png) [Mobile article](../test-results/phase-07-6/after/custom-article-390.png)

### Remaining scope and review

The palette retains the shared accessible dark link color. Branding media must already be eligible for public delivery. Selection grants no standalone public asset access. Institutional page authoring uses the six existing reserved destinations and the existing plain-text contract. The preview displays currently eligible content, including when reviewing an older saved configuration. It does not preserve a historical edition of the content. Preview links and forms are inert by design. Browser evidence is local Chromium. Physical-device, screen-reader and native zoom review remain open, as do exhaustive combinations of all optional selections and explicit owner visual approval.

## Separated-origin browser runs

The first two full isolated runs each passed 15 of 16 cases, including the owner MFA setup POST and server-rendered form check. The Website scenario first stopped on the version selector and then on the review copy selector. The application had rendered the correct values in both cases. The focused follow-up passed both the Website publishing and the extra responsive/preview authorization scenarios in 4.4 minutes. The second case checked all eight panels at 320, 390, 768, 1024, 1280, 1440 and 1920 px in dark mode. The first covered the same widths in the default theme. Branding passed four focused axe scans at 320 and 1440 px in light and dark. The private preview returned no-store, same-origin framing and no-referrer. Removing cookies returned the browser to login without private reader output. Essential reader navigation worked with JavaScript disabled.

[First run](../test-results/phase-07-6/https-first.log) [Second run](../test-results/phase-07-6/https-final.log) [Focused passes](../test-results/phase-07-6/https-site-final-focus.log)

The visual rebuild run passed 10 of 17 in 17.5 minutes. Editorial navigation, football edit completion, the staff recovery step, the unknown-route case and the public reader matrix timed out. The expanded Website smoke test picked the archive preset by a nested label, and the new review test reused an already consumed owner invitation. The final verification uses the combobox role for the preset and a separate invitation for each scenario. Website controls also now stay disabled until React hydrates and while a mutation or refresh is pending. [Visual rebuild HTTPS run](../test-results/phase-07-6/https-final-built-image.log)

The release suite passed 16 of 17 in 9 minutes, including the previously timed-out scenarios, exact website publication, and the public reader matrix. The final case initially failed because Playwright reported a server-rendered fieldset as enabled even though the HTML showed its native disabled attribute. The focused retry asserted that attribute directly and passed. It covered preview access, cookie removal, the script-free menu, protected framing and reflow in both themes. All 17 scenarios have passing results across the release suite and focused retry. [Release suite](../test-results/phase-07-6/https-release.log) [Focused retry](../test-results/phase-07-6/https-review-retry.log)

The focused retry also exposed low contrast in the dark validation screenshot. The final CSS-only build uses the studio foreground and surface with the existing error border color. The 57.5-second browser retry on that image passed the hydration, preview, responsive and validation tests, including the focused axe color contrast scan. I opened the new dark validation capture and checked the text and error border. [Final focused check](../test-results/phase-07-6/https-contrast.log) [Branding validation capture](../test-results/phase-07-6/after/branding-validation.png)

The isolated services were stopped with their volumes retained. The two original local environments remain running. Work stops at Phase 07.6.
