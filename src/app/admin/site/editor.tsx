"use client";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Globe2,
  History,
  Monitor,
  Smartphone,
} from "lucide-react";
import {
  websiteLabels,
  websiteModules,
  websiteSchema,
  type InstitutionDraft,
  type Website,
  type WebsiteCommand,
  type WebsiteModule,
} from "@/lib/website";
import type { websiteWorkspace } from "@/server/website";
import {
  Branding,
  Directories,
  Footer,
  Homepage,
  Knowledge,
  Navigation,
  SearchDefaults,
} from "./fields";
type Workspace = Awaited<ReturnType<typeof websiteWorkspace>>;
const modules = {
  branding: Branding,
  navigation: Navigation,
  homepage: Homepage,
  knowledge: Knowledge,
  directories: Directories,
  footer: Footer,
  search: SearchDefaults,
};
const subscribeHydration = () => () => {};
const hydrated = () => true;
const serverSnapshot = () => false;

function summarize(config: Website, labels: Record<string, string>) {
  const p = config.presentation;
  const named = (value: string) => labels[value] ?? "Unavailable selection";
  const picks = (ids: string[]) => ids.map(named).join(", ");
  const text = (row: {
    label: string;
    enabled: boolean;
    target: { kind: string; value: string } | null;
  }) =>
    row.label +
    (row.enabled ? "" : " (hidden)") +
    (row.target
      ? " → " +
        (row.target.kind === "route"
          ? row.target.value
          : named(row.target.value))
      : "");
  return [
    { label: "Site name", value: config.name },
    { label: "Tagline", value: config.tagline },
    { label: "Publication description", value: config.description },
    {
      label: "Search metadata defaults",
      value: p.search
        ? [p.search.titleSuffix || "Publication name", p.search.socialImage ? named(p.search.socialImage) : "No default image"].join(" · ")
        : "Publication name · No default image",
    },
    {
      label: "Palette and assets",
      value: [
        config.accent,
        p.logo ? named(p.logo) : "Text wordmark",
        p.favicon ? named(p.favicon) : "Default favicon",
      ].join(" · "),
    },
    {
      label: "Header menu",
      value:
        p.menu
          ?.map(
            (row) =>
              text(row) +
              (row.children.length
                ? " / " + row.children.map(text).join(", ")
                : ""),
          )
          .join(" / ") ?? "Inherited header",
    },
    {
      label: "Homepage",
      value:
        p.home
          ?.map((row) =>
            [
              row.label,
              row.description,
              row.enabled ? row.layout + " / " + row.mode : "hidden",
              "up to " + row.limit,
              picks(row.ids),
            ]
              .filter(Boolean)
              .join(" · "),
          )
          .join(" / ") ?? "Inherited homepage",
    },
    {
      label: "Knowledge Centre",
      value: p.knowledge
        ? [
            p.knowledge.title,
            p.knowledge.intro,
            p.knowledge.categories
              .filter((row) => row.enabled)
              .map((row) => row.key)
              .join(", "),
            p.knowledge.order
              .map((key) => {
                const item = p.knowledge?.[key];
                return item
                  ? [
                      key,
                      item.enabled ? item.mode : "hidden",
                      "up to " + item.limit,
                      picks(item.ids),
                    ]
                      .filter(Boolean)
                      .join(" ")
                  : "";
              })
              .join(", "),
          ].join(" · ")
        : "Inherited Knowledge Centre",
    },
    {
      label: "Directories and appearance",
      value: [
        picks(p.highlights.competitions),
        picks(p.highlights.teams),
        p.listings + " archives",
        p.related + " related articles",
      ]
        .filter(Boolean)
        .join(" · "),
    },
    {
      label: "Footer",
      value: [
        config.footer,
        p.footer
          ?.map(
            (group) =>
              group.label +
              (group.enabled ? "" : " (hidden)") +
              " → " +
              group.links.map(text).join(", "),
          )
          .join(" / ") ?? "Inherited groups",
        p.social.map((row) => row.url).join(", "),
      ]
        .filter(Boolean)
        .join(" · "),
    },
  ];
}

export function SiteEditor({
  initial,
  selected,
  prefix,
  page,
  searchPolicy,
}: {
  initial: Workspace;
  selected: WebsiteModule;
  prefix: string;
  page: number;
  searchPolicy: { origin: string; enabled: boolean };
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(
    subscribeHydration,
    hydrated,
    serverSnapshot,
  );
  const [config, set] = useState(initial.draft ?? initial.live);
  const [pending, setPending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = !ready || pending || refreshing;
  const sending = useRef(false);
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  const [validateDraft, setValidateDraft] = useState(false);
  const feedback = useRef<HTMLDivElement>(null);
  const success = useRef<HTMLParagraphElement>(null);
  const [device, chooseDevice] = useState<"desktop" | "mobile">("desktop");
  const [theme, chooseTheme] = useState<"light" | "dark">("light");
  const [preview, showPreview] = useState(false);
  const [previewSurface, setPreviewSurface] = useState(
    selected === "knowledge"
      ? "knowledge"
      : selected === "directories"
        ? "teams"
        : "home",
  );
  const [view, setView] = useState<"draft" | "live">(
    initial.draft ? "draft" : "live",
  );
  const [pageQuery, setPageQuery] = useState("");
  const pageResults = initial.pages.filter((row) =>
    (row.live.label + " /" + row.live.key)
      .toLocaleLowerCase()
      .includes(pageQuery.trim().toLocaleLowerCase()),
  );
  const [pageKey, selectPage] = useState(initial.pages[0].live.key);
  const pageRecord =
    initial.pages.find((row) => row.live.key === pageKey) ?? initial.pages[0];
  const [formPage, setPage] = useState<InstitutionDraft>(
    pageRecord.draft ?? pageRecord.live,
  );
  const snapshot = [
    initial.version, initial.revision, ...initial.pages.map((entry) => entry.revision),
  ].join(":");
  const [currentSnapshot, setCurrentSnapshot] = useState(snapshot);
  if (snapshot !== currentSnapshot) {
    setCurrentSnapshot(snapshot);
    set(initial.draft ?? initial.live);
    setPage(pageRecord.draft ?? pageRecord.live);
    setValidateDraft(false);
  }
  useEffect(() => {
    if (state && !busy) success.current?.focus();
  }, [busy, state]);
  const validation = validateDraft ? websiteSchema.safeParse(config) : null;
  const fieldTargets: Record<string, { id: string; label: string; hint: string }> =
    selected === "branding" ? {
      name: { id: "website-name", label: "Site name", hint: "Enter a site name of up to 80 characters." },
      tagline: { id: "website-tagline", label: "Tagline", hint: "Use up to 180 characters." },
      description: { id: "website-description", label: "Description", hint: "Use up to 300 characters." },
    } : selected === "search" ? {
      "presentation.search.titleSuffix": { id: "website-title-suffix", label: "Site title suffix", hint: "Use up to 80 characters or leave this field empty to use the publication name." },
      description: { id: "website-description", label: "Publication description", hint: "Use up to 300 characters." },
    } : {};
  const issues = validation && !validation.success
    ? validation.error.issues.slice(0, 5).map((issue) => {
        const path = issue.path.join(".");
        const field = fieldTargets[path];
        return {
          path,
          id: field?.id,
          label: field?.label ?? websiteLabels[selected],
          message: field?.hint ?? issue.message,
        };
      })
    : [];
  const fieldErrors = Object.fromEntries(
    issues.flatMap(({ id, message }) => id ? [[id, message]] : []),
  );
  const dirty =
    JSON.stringify(config) !== JSON.stringify(initial.draft ?? initial.live) ||
    JSON.stringify(formPage) !==
      JSON.stringify(pageRecord.draft ?? pageRecord.live);
  const saved = Boolean(initial.draft);
  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  function edit(change: (draft: Website) => void) {
    set((previous) => {
      const draft = structuredClone(previous);
      change(draft);
      return draft;
    });
    setError("");
  }
  async function send(command: WebsiteCommand, message: string) {
    if (busy || sending.current) return;
    sending.current = true;
    setPending(true);
    setError("");
    setState("");
    try {
      const res = await fetch(prefix + "/api/site", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      });
      const body: { error?: string; issues?: string[] } = await res.json();
      if (!res.ok)
        throw Error(
          [body.error, ...(body.issues ?? [])].filter(Boolean).join(" ") ||
            "The update failed.",
        );
      setState(message);
      startRefresh(() => router.refresh());
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not save changes.",
      );
      requestAnimationFrame(() => feedback.current?.focus());
    } finally {
      sending.current = false;
      setPending(false);
    }
  }
  function save() {
    const parsed = websiteSchema.safeParse(config);
    if (!parsed.success) {
      setState("");
      setError("");
      setValidateDraft(true);
      requestAnimationFrame(() => feedback.current?.focus());
      return;
    }
    void send(
      { action: "save", revision: initial.revision, draft: parsed.data },
      "Website draft saved.",
    );
  }
  const mode = selected === "pages" ? "page" : previewSurface;
  const query = new URLSearchParams({
    surface: mode,
    theme,
    view,
    revision: String(mode === "page" ? pageRecord.revision : initial.revision),
    page: pageKey,
  });
  const previewUrl = prefix + "/site/preview?" + query;
  const Editor =
    selected in modules ? modules[selected as keyof typeof modules] : null;
  const before = summarize(initial.live, initial.labels);
  const after = summarize(initial.draft ?? initial.live, initial.labels);
  const differences = after.flatMap((entry, index) =>
    entry.value === before[index].value
      ? []
      : [{ ...entry, old: before[index].value }],
  );
  const isDifferent =
    saved && JSON.stringify(initial.live) !== JSON.stringify(initial.draft);
  const mayLeave = () =>
    !dirty || confirm("Leave this module and discard unsaved form changes?");
  return (
    <div className="site-workspace">
      <header className="site-title">
        <div>
          <p className="a-muted">
            <Globe2 size={16} aria-hidden="true" /> Website
          </p>
          <h1>{websiteLabels[selected]}</h1>
          <p className="a-muted">
            Live version {initial.version} ·{" "}
            {dirty
              ? "Unsaved changes"
              : saved
                ? "Draft revision " + initial.revision
                : "No saved website draft"}
          </p>
        </div>
        <div className="site-actions">
          <button
            className="a-button"
            disabled={busy}
            type="button"
            onClick={() => showPreview(!preview)}
          >
            {preview ? "Hide preview" : "Preview saved settings"}
          </button>
          {Editor && (
            <button
              className="a-button"
              disabled={busy || !dirty}
              type="button"
              onClick={save}
            >
              Save draft
            </button>
          )}
          {selected !== "changes" && (
            <a
              className="a-button primary"
              href={prefix + "/site?module=changes"}
              onClick={(event) => {
                if (!mayLeave()) event.preventDefault();
              }}
            >
              Review &amp; publish
            </a>
          )}
        </div>
      </header>
      <nav className="site-tabs" aria-label="Website settings">
        {websiteModules.map((key) => (
          <a
            key={key}
            href={prefix + "/site?module=" + key}
            aria-current={key === selected ? "page" : undefined}
            onClick={(event) => {
              if (!mayLeave()) event.preventDefault();
            }}
          >
            {websiteLabels[key]}
          </a>
        ))}
      </nav>
      {(error || issues.length > 0) && (
        <div className="site-error" role="alert" tabIndex={-1} ref={feedback} aria-labelledby="website-error-heading">
          <h2 id="website-error-heading">{error ? "Update failed" : "Review the Website draft"}</h2>
          {error ? <p>{error}</p> : (
            <ul>
              {issues.map(({ id, label, message, path }, index) => (
                <li key={path + ":" + index}>
                  {id ? (
                    <a href={"#" + id} onClick={(event) => {
                      const field = document.getElementById(id);
                      if (field) {
                        event.preventDefault();
                        field.focus();
                      }
                    }}>{label}</a>
                  ) : <strong>{label}</strong>}
                  {" — "}{message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p role="status" tabIndex={-1} ref={success} className={state ? "site-note" : "site-live-status"}>
        {state && <><Check size={15} aria-hidden="true" />{state}</>}
      </p>
      <div className="site-columns" data-preview={preview}>
        <div className="site-form">
          {Editor && (
            <fieldset disabled={busy} className="site-fields">
              {selected === "search" && (
                <section className="site-search-policy">
                  <h2>{searchPolicy.enabled ? "Deployment indexing enabled" : "Deployment indexing disabled"}</h2>
                  <p>Public origin · <code>{searchPolicy.origin}</code></p>
                  <p>{searchPolicy.enabled ? "Crawling is permitted on the public host." : "Robots disallows crawling and pages carry noindex."}</p>
                  <a href={prefix + "/site/diagnostics"}>Open local SEO diagnostics</a>
                </section>
              )}
              <Editor config={config} edit={edit} prefix={prefix} fieldErrors={fieldErrors} />
            </fieldset>
          )}
          {selected === "pages" && (
            <fieldset disabled={busy}>
              <legend>Page content</legend>
              <label>
                Find pages
                <input
                  type="search"
                  maxLength={80}
                  value={pageQuery}
                  onChange={(event) => setPageQuery(event.target.value)}
                />
              </label>
              <ul
                className="site-page-list"
                aria-label="Institutional destinations"
              >
                {pageResults.map((row) => (
                  <li key={row.live.key}>
                    <button
                      type="button"
                      className="a-button"
                      aria-pressed={pageKey === row.live.key}
                      onClick={() => {
                        if (mayLeave()) {
                          selectPage(row.live.key);
                          setPage(row.draft ?? row.live);
                        }
                      }}
                    >
                      {row.live.label}
                    </button>
                    <span>
                      {row.live.enabled ? "Published" : "Unpublished"}
                      {row.draft ? " · draft" : ""}
                    </span>
                  </li>
                ))}
              </ul>
              {!pageResults.length && <p>No pages match your search.</p>}

              <p>
                /{pageKey}
                {pageRecord.modified
                  ? " · " + new Date(pageRecord.modified).toLocaleDateString()
                  : ""}
              </p>
              <label>
                Title
                <input
                  maxLength={80}
                  value={formPage.label}
                  onChange={(event) =>
                    setPage({ ...formPage, label: event.target.value })
                  }
                />
              </label>
              <label>
                Meta description
                <textarea
                  rows={3}
                  maxLength={300}
                  value={formPage.description}
                  onChange={(event) =>
                    setPage({ ...formPage, description: event.target.value })
                  }
                />
              </label>
              <label>
                Approved plain text
                <textarea
                  rows={12}
                  maxLength={12000}
                  value={formPage.body}
                  onChange={(event) =>
                    setPage({ ...formPage, body: event.target.value })
                  }
                />
              </label>
              <label className="site-check">
                <input
                  type="checkbox"
                  checked={formPage.enabled}
                  onChange={(event) =>
                    setPage({ ...formPage, enabled: event.target.checked })
                  }
                />
                Publish this page when applied
              </label>
              <div className="site-actions">
                <button
                  className="a-button"
                  type="button"
                  disabled={!dirty}
                  onClick={() =>
                    void send(
                      {
                        action: "save-page",
                        page: formPage,
                        revision: pageRecord.revision,
                      },
                      "Page draft saved.",
                    )
                  }
                >
                  Save page draft
                </button>
                <button
                  className="a-button primary"
                  type="button"
                  disabled={!pageRecord.draft || dirty}
                  onClick={() => {
                    if (
                      confirm(
                        pageRecord.draft?.enabled
                          ? "Publish the saved institutional page revision?"
                          : "Withdraw this institutional page from readers?",
                      )
                    )
                      void send(
                        {
                          action: "publish-page",
                          key: pageKey,
                          revision: pageRecord.revision,
                        },
                        "Page publication updated.",
                      );
                  }}
                >
                  {pageRecord.draft?.enabled === false
                    ? "Withdraw page"
                    : "Publish page"}
                </button>
              </div>
            </fieldset>
          )}
          {selected === "changes" && (
            <>
              <fieldset>
                <legend>Review saved changes</legend>
                {isDifferent ? (
                  <>
                    <p>
                      Draft {initial.revision} compared with live version{" "}
                      {initial.version}.
                    </p>
                    {differences.length > 0 ? (
                      <dl className="site-diff">
                        {differences.map((row) => (
                          <div key={row.label}>
                            <dt>{row.label}</dt>
                            <dd>
                              <span>Before</span>
                              {row.old || "—"}
                            </dd>
                            <dd>
                              <span>After</span>
                              {row.value || "—"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p>
                        Saved selections or settings changed. Open the draft
                        preview and individual modules to inspect the exact
                        configuration.
                      </p>
                    )}
                    {initial.issues.length > 0 ? (
                      <ul className="site-error">
                        {initial.issues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="site-note">
                        Saved references passed review.
                      </p>
                    )}
                    <button
                      type="button"
                      className="a-button primary"
                      disabled={busy || Boolean(initial.issues.length)}
                      onClick={() => {
                        if (
                          confirm(
                            "Publish this exact website draft to readers?",
                          )
                        )
                          void send(
                            {
                              action: "publish",
                              revision: initial.revision,
                              live: initial.version,
                            },
                            "Website published.",
                          );
                      }}
                    >
                      Publish changes
                    </button>
                  </>
                ) : (
                  <p>No changes to publish.</p>
                )}
                {saved && (
                  <button
                    type="button"
                    className="a-button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Discard the saved website draft? The live website is kept.",
                        )
                      )
                        void send(
                          { action: "discard", revision: initial.revision },
                          "Draft discarded.",
                        );
                    }}
                  >
                    Discard draft
                  </button>
                )}
              </fieldset>
              <fieldset>
                <legend>Version history</legend>
                {initial.history.length ? (
                  <ol className="site-history">
                    {initial.history.map((item) => (
                      <li key={item.version}>
                        <div>
                          <History size={16} aria-hidden="true" />
                          <strong>
                            Version {item.version}
                            {item.version === initial.version ? " · live" : ""}
                          </strong>
                          <time dateTime={item.publishedAt}>
                            {new Date(item.publishedAt).toLocaleString()}
                          </time>
                        </div>
                        <button
                          type="button"
                          className="a-button"
                          disabled={busy}
                          onClick={() => {
                            if (
                              confirm(
                                "Restore version " +
                                  item.version +
                                  " as the website draft?",
                              )
                            )
                              void send(
                                {
                                  action: "restore",
                                  revision: initial.revision,
                                  version: item.version,
                                },
                                "Version restored as draft.",
                              );
                          }}
                        >
                          Restore as draft
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>No stored editions yet.</p>
                )}
                <nav
                  className="site-actions"
                  aria-label="Version history pages"
                >
                  {page > 1 && (
                    <a href={"?module=changes&page=" + (page - 1)}>Previous</a>
                  )}
                  {initial.hasMore && (
                    <a href={"?module=changes&page=" + (page + 1)}>Next</a>
                  )}
                </nav>
              </fieldset>
            </>
          )}
        </div>
        {preview && (
          <aside className="site-preview" aria-label="Reader preview">
            <div className="site-preview-controls">
              <h2>Reader preview</h2>
              <label>
                Version
                <select
                  value={view}
                  onChange={(event) =>
                    setView(event.target.value === "draft" ? "draft" : "live")
                  }
                >
                  <option value="live">Live</option>
                  <option
                    value="draft"
                    disabled={selected === "pages" ? !pageRecord.draft : !saved}
                  >
                    Saved draft
                  </option>
                </select>
              </label>
              {selected !== "pages" && (
                <label>
                  Page
                  <select
                    value={previewSurface}
                    onChange={(event) => setPreviewSurface(event.target.value)}
                  >
                    <option value="home">Homepage</option>
                    <option value="knowledge">Knowledge Centre</option>
                    <option value="teams">Teams</option>
                    <option value="competitions">Competitions</option>
                    <option value="article">Published article</option>
                    <option value="archive">Latest archive</option>
                  </select>
                </label>
              )}
              <label>
                Appearance
                <select
                  value={theme}
                  onChange={(event) =>
                    chooseTheme(
                      event.target.value === "dark" ? "dark" : "light",
                    )
                  }
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>
              <div className="site-actions">
                <button
                  className="a-button"
                  aria-pressed={device === "desktop"}
                  type="button"
                  onClick={() => chooseDevice("desktop")}
                >
                  <Monitor size={16} /> Desktop
                </button>
                <button
                  className="a-button"
                  aria-pressed={device === "mobile"}
                  type="button"
                  onClick={() => chooseDevice("mobile")}
                >
                  <Smartphone size={16} /> Mobile
                </button>
              </div>
              <a
                className="a-button"
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open full preview <ArrowUpRight size={16} />
              </a>
              <p>
                Uses saved settings and currently eligible published content.
              </p>
            </div>
            <iframe
              title="Protected reader preview"
              src={previewUrl}
              data-device={device}
              referrerPolicy="no-referrer"
            />
          </aside>
        )}
      </div>
    </div>
  );
}
