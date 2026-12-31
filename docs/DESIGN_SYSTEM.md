# Design system and UI standards

## Phase 04 implemented writing and media workspace

The existing studio shell/tokens now support a responsive writing canvas and stacked mobile settings, compact formatting toolbar, visible draft/version/word-count state, organization/SEO/source/TOC/history panels and private desktop/mobile preview. The rich editor loads on demand only on article editing screens; public pages do not import it. Light/dark and 320px reflow are verification targets, alongside keyboard focus and automated axe checks; full screen-reader/zoom review remains manual.

Media uses genuine upload progress/processing states, grid/list, file selection as a drag/drop alternative, private selection dialogs and rights/reference information. Series drag/drop has named up/down alternatives. Native dialogs retain focus/escape behavior. Combobox suggestions support arrow/Enter/Escape. Conflicts and encrypted recovery require explicit comparison/review, never silent overwrite. Markdown conversion has visible loss warnings. Readable shared server-rendered prose is reusable by future public templates without adding a public page now. See [Phase 04 report](PHASE_04_REPORT.md).

## Direction
Independent professional football publication; modern, restrained, editorial-first, mobile-first. Admin inspiration: clean workspace products, not a clone. No final logo, palette or brand name approved. Provisional neutral slate surfaces with restrained emerald accent, configurable brand name, light/dark mode with contrast validated in both. Inter body and Space Grotesk headings, locally hosted or build-time fonts with reliable fallback; no browser-time third-party font dependency. Body article 17–18px desktop / 16–17px mobile, line-height 1.75–1.8, readable measure 65–75ch. Use semantic token roles for text, background, border, accent, focus, success/warning/error; use CSS variables, consistent 4/8px spacing, modest radii, intentional typography. No color alone to convey status.

## Public UI
Header logo, accessible desktop dropdowns, mobile disclosure menu, search and appearance. Menus support keyboard, escape, focus return; no hover-only controls. Avoid oversized sticky bars and mobile horizontal overflow. Homepage editorial hero with real featured article, responsive cards and consistent metadata; show relevant sections only when populated. Article templates use narrow reading column, optional desktop sidebar, mobile inline TOC, readable tables with accessible overflow, reserved media dimensions and sensible captions. Stable headings/anchor links, optional reading progress and jump-to-top with reduced motion. Category/entity/series layouts distinct but reusable; article cards always link to canonical destination. Do not use random stock imagery or fabricated football headlines as live content. Local fixtures clearly labeled.

## Admin UI
Use an independent administrative layout and navigation URL builder: local `/admin` paths, clean root-relative paths on the configured admin production origin. Shared document ancestors contain only safe common primitives/tokens, never public ad slots, marketing tags or public session providers. Administrative pages, auth flows, errors and loading states must remain noindex/private with their own CSP/header policy. Linking to a public article/preview uses the configured public origin and never forwards staff cookies or puts session tokens in URLs. Cookie isolation, preview authorization and accessibility must be tested rather than inferred from layout separation. The Phase 01 foundation remains unchanged; these rules apply when admin is implemented.

Responsive sidebar + compact top bar, logical groupings: Workspace (overview/articles/calendar/tasks), Content (categories/tags/topics/series/media/authors), Football Data (competitions/teams/seasons/fixtures), Website (navigation/homepage/pages/footer/branding/SEO/redirects), Settings (users/roles/integrations/audit). Show only implemented accessible destinations. Data tables: search, filter, sort, pagination, bulk actions when relevant, selection status and keyboard operation. Real empty/loading/error states; confirm destructive actions; accessible dialogs and form validation. Article editor: writing canvas + settings panels (content, organization, SEO, publication), autosave status, desktop/mobile preview, per-competition section selectors and placement preview. Make decisions explicit, not hidden auto changes. Dashboard uses actual counts, no made-up analytics.

## Accessibility
WCAG 2.2 AA target. Semantic landmarks and headings, skip link, meaningful labels/alt, visible focus not obscured, contrast (normal text 4.5:1, large text 3:1; relevant non-text 3:1), accessible touch targets (WCAG minimum 24 CSS px with exceptions, prefer 44px), keyboard/screen reader support, focus management and live announcements for meaningful async state, no keyboard traps. Test 320px reflow, zoom, both themes, reduced motion, forms and menus. Use accessible primitives but verify behavior manually; automated scores are not conformance.

Keep visible words in accessible names for reader and Studio actions. Published article headings reached from contents links accept focus without becoming sequential tab stops. Website validation pairs a navigable summary with field descriptions and preserves form values. Saved feedback stays available across the revision refresh. Keep actual screen-reader, browser-native zoom and physical-device checks separate from automation. [Phase 07.8 evidence](PHASE_07_8_REPORT.md)

## Phase 03 administrative patterns

The shell uses the existing Inter/Space Grotesk, Lucide, Tailwind build pipeline and semantic studio CSS tokens. `workspace.css` extends the authentication palette with panel, hover and accent surfaces; no competing component library or new runtime dependency. Use restrained one-pixel borders, compact type, modest radii, ample spacing and honest content. System/light/dark appearance applies to the shell and dialogs; auth understands the same saved theme. Only theme, sidebar width and collapsed navigation groups are persisted locally, never identity data. Preferences are optional if browser storage is unavailable.

Reusable primitives in `src/components/admin/primitives.tsx`: page header, labeled field, search, status, accessible table/caption/scroll region, pagination, empty/loading states, disclosure action menu and native modal dialog/drawer. Native dialogs trap focus, support Escape and restore focus to their trigger. Row-menu actions close their disclosure and return focus before opening a dialog. Account tabs support Left/Right/Home/End with roving tab stops. Action feedback uses alert/status announcements and dismissible success toasts. Destructive/sensitive staff, invitation, role assignment/deletion and session actions use explicit confirmation. Submission buttons indicate pending state; failures keep forms open.

`AdminShell` owns responsive sidebar, grouped disclosure navigation, active indicators, compact icon mode with accessible names, breadcrumbs, profile disclosure/logout, appearance selection and the main landmark targeted by the existing skip link. Compact desktop mode keeps destinations accessible even when expanded groups were saved closed. The mobile drawer exposes only authorized links. Narrow tables scroll within a labeled keyboard-focusable region rather than widening the page. Sessions and personal settings use reflowing cards; reduced-motion preference disables nonessential motion.

Overview statistics and activity come from permission-checked queries, never fabricated publishing/visitor counts. Future modules appear only in internal configuration and are absent from rendered links. Staff filters use GET URLs; blank searches/filter results have actionable empty states. Invitation and role forms use real server commands. MFA secrets/recovery material must never appear in screenshots; capture management views only after secret dialogs are closed.

See PHASE_03_REPORT for actual responsive/theme/axe/keyboard results. Human screen-reader and real-browser zoom review remain separate checks; automated accessibility is not WCAG certification.

## Phase 1 design deliverable
Minimal polished public foundation with working brand, typography, responsive shell, true empty state, actual local routes only and tokens; no pretend articles, fake metrics or public unprotected admin dashboard. Admin design and full brand work follow later phases.

## Phase 05 editorial workspace

Publishing panels show working state separately from public availability and show pinned schedule semantics before confirmation. Exact saved article/workflow versions protect actions; dirty content must save first. Mandatory readiness blockers and optional recommendations are separate; there is no word-count gate or SEO score. Submitted revisions have a dedicated private review route and retained-revision comparison. Task instructions and notes are private and never presented as public bylines.

Calendar month view uses a semantic table in a labeled scrollable region; agenda is a native list. Publication/deadline labels distinguish event meaning independently of color. Month navigation and date/time forms work with keyboard; no drag interaction is required. Notifications expose real unread counts, own read/all operations and honest empty states. Failed job history and worker heartbeat are sourced from PostgreSQL, with the observation time captured server-side. Independent theme tokens, focus styles, responsive controls and no public marketing scripts apply to every new screen. Automated axe/reflow and screenshot evidence are recorded in PHASE_05_REPORT; full manual screen-reader conformance remains a launch check.

## Phase 06 football administration

Reuse the established shell, typography, tokens, appearance selector, dialogs, fields, tables and searchable entity selector. Football forms expose only fields relevant to competition/team/season/fixture. Optional article placement remains collapsed; a general article requires no football entity. Read-only roles see persisted information with save controls disabled/absent, and the server enforces the same authority.

Entity details have labelled information/section/membership/curation anchors, explicit readiness/status/version indicators, honest empty/error/success feedback, optional media and bounded selectors. Section and featured ordering use labelled Up/Down buttons usable by keyboard; no drag-only operation. Responsive two-column forms/cards collapse to one column. Destructive archival/deletion and replacements require deliberate confirmation. Proposed navigation is a labelled preview without fake public links. Admin layouts remain noindex/private, free of public marketing/advertising. Automated axe/reflow/theme coverage and retained screenshots are reported in PHASE_06_REPORT; this does not claim a complete human accessibility audit.

## Reader surface
Use scoped reader rules with Space Grotesk headings and Inter body, 46rem article measure and a responsive grid. Theme selection is system, dark or light. Keep administrative styles separate. Both existing Fontsource packages declare OFL-1.1.

## Phase 07.3 article presentation

Canonical articles share the approved masthead, footer and themes. The desktop reading measure is up to 760px, with a 264px rail and 40px gap when the content supports one. Narrow layouts use the full available reading width with 16px phone gutters. Use an editorial rail for short related coverage, an eligible fixture card for analysis, and genuine ordered reading links for guides. Prefer native contents disclosures on phones. Landscape covers use 16:9. Portraits preserve the subject and the original aspect ratio. Inline images and tables use their published dimensions and captions. A repeated excerpt can be omitted above the body when it exactly matches the first paragraph. Keep authored subtitles and prose. Use the existing shared heading and body fonts, high-contrast focus, and a reduced-motion-safe progress indicator.

## Phase 07.4 football discovery

Football directories use compact marks or monograms, a concise header and 3/2/1-column result grids within the existing reader shell. Hubs use a compact identity banner, visible configured section links, a lead-and-rail feature module and bounded section previews. The Match Analysis centre keeps the tactical banner and aligns the archive tabs and native filter disclosure above its feature and uniform media cards. Required credits and color contrast follow the shared reader policies.

## Phase 07.5 learning surfaces

Use the shared reader tint and pitch motif for compact learning heroes. The landing prioritizes the four educational destinations, then actual guides, topics and series. Browse grids use the established responsive shell. Series rows use compact protected thumbnails and a marked reading order, with optional related content following on narrow screens. Missing eligible imagery uses the shared text or pitch treatment.

## Phase 07.6 Website workspace

Use the existing studio shell and separate Website module tabs. Reordering uses labeled controls that remain available with keyboard or touch. The same preview renders the saved draft or live configuration through the shared reader. Its phone view uses a real narrow viewport. The full protected preview is available when a side panel is constrained. Public presentation remains inherited unless an owner publishes a preset.
