"use client";
import { useState } from "react";
import {
  fixedTargets,
  homeModules,
  initialKnowledge,
  socials,
  websiteTarget,
  type HomeModule,
  type Presentation,
  type SiteLink,
  type Target,
  type Website,
} from "@/lib/website";
import { titleCase } from "@/lib/publication";
import { Move, Picker, reorder } from "./picker";

export type EditWebsite = (change: (draft: Website) => void) => void;
type FieldErrors = Record<string, string>;

function fieldFeedback(id: string, errors: FieldErrors) {
  return {
    id,
    "aria-invalid": errors[id] ? true : undefined,
    "aria-describedby": errors[id] ? id + "-error" : undefined,
  };
}

function FieldError({ id, errors }: { id: string; errors: FieldErrors }) {
  return errors[id] ? <span className="site-field-error" id={id + "-error"}>{errors[id]}</span> : null;
}
const id = () => crypto.randomUUID();
const getLabel = (path: string) =>
  path === "/" ? "Home" : titleCase(path.split("/").at(-1) ?? path);
const kinds = [
  "route",
  "article",
  "topic",
  "series",
  "team",
  "competition",
] as const;
function LinkFields({
  row,
  prefix,
  set,
  group = false,
}: {
  row: SiteLink;
  prefix: string;
  set: (row: SiteLink) => void;
  group?: boolean;
}) {
  const [kind, setKind] = useState<Target["kind"]>(row.target?.kind ?? "route");
  return (
    <div className="site-inline-fields">
      <label>
        Label
        <input
          value={row.label}
          maxLength={80}
          onChange={(event) => set({ ...row, label: event.target.value })}
        />
      </label>
      <label>
        Destination type
        <select
          value={kind}
          onChange={(event) => {
            const next = kinds.find((value) => value === event.target.value);
            if (next) {
              setKind(next);
              set({ ...row, target: null });
            }
          }}
        >
          {kinds.map((value) => (
            <option key={value} value={value}>
              {titleCase(value)}
            </option>
          ))}
        </select>
      </label>
      {kind === "route" ? (
        <label>
          Destination
          <select
            value={row.target?.value ?? ""}
            onChange={(event) => {
              const parsed = websiteTarget.safeParse({
                kind,
                value: event.target.value,
              });
              set({ ...row, target: parsed.success ? parsed.data : null });
            }}
          >
            <option value="">
              {group ? "Disclosure only" : "Choose a destination"}
            </option>
            {fixedTargets.map((path) => (
              <option key={path} value={path}>
                {getLabel(path)} ({path})
              </option>
            ))}
          </select>
        </label>
      ) : (
        <Picker
          kind={kind}
          ids={row.target?.kind === kind ? [row.target.value] : []}
          label={kind}
          limit={1}
          prefix={prefix}
          set={(ids) => {
            const parsed = websiteTarget.safeParse({ kind, value: ids[0] });
            set({ ...row, target: parsed.success ? parsed.data : null });
          }}
        />
      )}
      <label className="site-check">
        <input
          type="checkbox"
          checked={row.enabled}
          onChange={(event) => set({ ...row, enabled: event.target.checked })}
        />
        Visible
      </label>
    </div>
  );
}
const newLink = (): SiteLink => ({
  id: id(),
  label: "New link",
  target: { kind: "route", value: "/latest" },
  enabled: true,
});

export function Branding({
  config,
  edit,
  prefix,
  fieldErrors,
}: {
  config: Website;
  edit: EditWebsite;
  prefix: string;
  fieldErrors: FieldErrors;
}) {
  return (
    <>
      <fieldset>
        <legend>Site identity</legend>
        {(["name", "tagline", "description"] as const).map((key) => (
          <div key={key}>
            <label>
              {key === "name" ? "Site name" : titleCase(key)}
              <input
                {...fieldFeedback("website-" + key, fieldErrors)}
                value={config[key]}
                maxLength={key === "name" ? 80 : key === "tagline" ? 180 : 300}
                onChange={(event) =>
                  edit((draft) => {
                    draft[key] = event.target.value;
                  })
                }
              />
            </label>
            <FieldError id={"website-" + key} errors={fieldErrors} />
          </div>
        ))}
        {(["logo", "favicon"] as const).map((key) => (
          <section key={key}>
            <h3>{titleCase(key)}</h3>
            <p>
              Choose a ready {key === "favicon" ? "square " : ""}raster image
              already published by this site.
            </p>
            <Picker
              label={key}
              kind="asset"
              ids={config.presentation[key] ? [config.presentation[key]] : []}
              prefix={prefix}
              limit={1}
              set={(ids) =>
                edit((draft) => {
                  draft.presentation[key] = ids[0] ?? null;
                })
              }
            />
          </section>
        ))}
      </fieldset>
      <fieldset>
        <legend>Brand palette</legend>
        <label>
          Accent
          <select
            value={config.accent}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "blue" || value === "indigo" || value === "green")
                edit((draft) => {
                  draft.accent = value;
                });
            }}
          >
            <option value="blue">Cobalt blue</option>
            <option value="indigo">Indigo</option>
            <option value="green">Green</option>
          </select>
        </label>
        <p>
          Light palettes use fixed accessible accent colors. Dark readers use
          the existing light-blue accent. Typography uses Space Grotesk and
          Inter.
        </p>
      </fieldset>
    </>
  );
}
export function Navigation({
  config,
  edit,
  prefix,
}: {
  config: Website;
  edit: EditWebsite;
  prefix: string;
}) {
  const menu = config.presentation.menu;
  function set(value: Presentation["menu"]) {
    edit((draft) => {
      draft.presentation.menu = value;
    });
  }
  return (
    <fieldset>
      <legend>Header menu</legend>
      {menu === null ? (
        <>
          <p>
            Use the existing publication navigation and its built-in Analysis
            and Knowledge menus.
          </p>
          <button
            type="button"
            className="a-button"
            onClick={() =>
              set(
                config.links
                  .filter(
                    (item) =>
                      item.enabled && !item.footer && item.key !== "search",
                  )
                  .map((item) => ({
                    ...newLink(),
                    label: item.label,
                    target: { kind: "route", value: "/" + item.key },
                    children:
                      item.key === "knowledge"
                        ? [
                            "/knowledge",
                            "/football-explained",
                            "/category/competition-guides",
                            "/category/football-tactics",
                            "/category/football-history-records",
                            "/topics",
                            "/series",
                          ].map((path) => ({
                            ...newLink(),
                            label: getLabel(path),
                            target: { kind: "route", value: path },
                          }))
                        : item.key === "match-analysis"
                          ? [
                              "/match-analysis",
                              "/match-analysis/pre-match",
                              "/match-analysis/post-match",
                            ].map((path) => ({
                              ...newLink(),
                              label: getLabel(path),
                              target: { kind: "route", value: path },
                            }))
                          : [],
                  })),
              )
            }
          >
            Customize header
          </button>
        </>
      ) : (
        <>
          <p>
            Two levels are supported. An empty custom menu shows the publication
            name, Search and Appearance.
          </p>
          {menu.map((item, index) => (
            <details key={item.id} open={index === 0 || undefined}>
              <summary>{item.label}</summary>
              <LinkFields
                row={item}
                prefix={prefix}
                group
                set={(row) =>
                  set(
                    menu.map((entry) =>
                      entry.id === item.id ? { ...item, ...row } : entry,
                    ),
                  )
                }
              />
              <Move
                index={index}
                count={menu.length}
                label={item.label}
                move={(to) => set(reorder(menu, index, to))}
              />
              <label>
                Move into menu
                <select
                  value=""
                  disabled={item.children.length > 0}
                  onChange={(event) => {
                    const parent = event.target.value;
                    if (parent)
                      set(
                        menu
                          .filter((entry) => entry.id !== item.id)
                          .map((entry) =>
                            entry.id === parent
                              ? {
                                  ...entry,
                                  children: [
                                    ...entry.children,
                                    {
                                      id: item.id,
                                      label: item.label,
                                      enabled: item.enabled,
                                      target: item.target,
                                    },
                                  ],
                                }
                              : entry,
                          ),
                      );
                  }}
                >
                  <option value="">Keep at top level</option>
                  {menu
                    .filter(
                      (entry) =>
                        entry.id !== item.id && entry.children.length < 12,
                    )
                    .map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                </select>
              </label>
              {item.children.map((child, childIndex) => (
                <section className="site-child" key={child.id}>
                  <strong>{child.label}</strong>
                  <LinkFields
                    row={child}
                    prefix={prefix}
                    set={(row) =>
                      set(
                        menu.map((entry) =>
                          entry.id === item.id
                            ? {
                                ...entry,
                                children: entry.children.map((c) =>
                                  c.id === child.id ? row : c,
                                ),
                              }
                            : entry,
                        ),
                      )
                    }
                  />
                  <Move
                    index={childIndex}
                    count={item.children.length}
                    label={child.label}
                    move={(to) =>
                      set(
                        menu.map((entry) =>
                          entry.id === item.id
                            ? {
                                ...entry,
                                children: reorder(
                                  entry.children,
                                  childIndex,
                                  to,
                                ),
                              }
                            : entry,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="a-button"
                    onClick={() =>
                      set([
                        ...menu.map((entry) =>
                          entry.id === item.id
                            ? {
                                ...entry,
                                children: entry.children.filter(
                                  (c) => c.id !== child.id,
                                ),
                              }
                            : entry,
                        ),
                        { ...child, children: [] },
                      ])
                    }
                  >
                    Move to top level
                  </button>
                  <button
                    type="button"
                    className="a-button"
                    onClick={() => {
                      if (confirm("Remove this submenu link from the draft?"))
                        set(
                          menu.map((entry) =>
                            entry.id === item.id
                              ? {
                                  ...entry,
                                  children: entry.children.filter(
                                    (c) => c.id !== child.id,
                                  ),
                                }
                              : entry,
                          ),
                        );
                    }}
                  >
                    Remove link
                  </button>
                </section>
              ))}
              <button
                type="button"
                className="a-button"
                disabled={item.children.length >= 12}
                onClick={() =>
                  set(
                    menu.map((entry) =>
                      entry.id === item.id
                        ? { ...entry, children: [...entry.children, newLink()] }
                        : entry,
                    ),
                  )
                }
              >
                Add submenu link
              </button>
              <button
                type="button"
                className="a-button"
                onClick={() => {
                  if (
                    confirm(
                      "Remove this menu item and its submenu links from the draft?",
                    )
                  )
                    set(menu.filter((entry) => entry.id !== item.id));
                }}
              >
                Remove menu item
              </button>
            </details>
          ))}
          <button
            type="button"
            className="a-button"
            disabled={menu.length >= 24}
            onClick={() => set([...menu, { ...newLink(), children: [] }])}
          >
            Add menu item
          </button>
          <button
            type="button"
            className="a-button"
            onClick={() => {
              if (confirm("Restore inherited header navigation in the draft?"))
                set(null);
            }}
          >
            Use inherited header
          </button>
        </>
      )}
    </fieldset>
  );
}
function makeHome(key: HomeModule["key"]): HomeModule {
  return {
    key,
    label: key === "learning" ? "Knowledge Centre" : titleCase(key),
    description: "",
    enabled: true,
    limit: key === "featured" ? 3 : 6,
    layout: "inherit",
    mode: "inherit",
    ids: [],
  };
}
export function Homepage({
  config,
  edit,
  prefix,
}: {
  config: Website;
  edit: EditWebsite;
  prefix: string;
}) {
  const home = config.presentation.home;
  const [add, setAdd] = useState<HomeModule["key"]>("learning");
  function set(value: Presentation["home"]) {
    edit((draft) => {
      draft.presentation.home = value;
    });
  }
  return (
    <fieldset>
      <legend>Homepage sections</legend>
      {home === null ? (
        <>
          <p>The homepage uses its current sections and order.</p>
          <button
            className="a-button"
            type="button"
            onClick={() => {
              const rows = config.sections.map((item) => ({
                ...makeHome(item.key),
                label: item.label,
                description: item.description,
                enabled: item.enabled,
                limit:
                  item.key === "featured"
                    ? Math.min(3, item.limit)
                    : item.limit,
              }));
              const band = rows.findIndex(
                (row) => row.key === "football-explained",
              );
              set([
                ...rows.slice(0, band),
                makeHome("learning"),
                ...rows.slice(band),
              ]);
            }}
          >
            Customize sections
          </button>
        </>
      ) : (
        <>
          {home.map((row, index) => {
            function update(fields: Partial<HomeModule>) {
              set(
                home?.map((item) =>
                  item.key === row.key ? { ...item, ...fields } : item,
                ) ?? [],
              );
            }
            const identity = row.key === "teams" || row.key === "competitions";
            return (
              <details key={row.key} open={index === 0 || undefined}>
                <summary>{row.label}</summary>
                <label>
                  Section title
                  <input
                    value={row.label}
                    onChange={(event) => update({ label: event.target.value })}
                  />
                </label>
                <label className="site-check">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(event) =>
                      update({ enabled: event.target.checked })
                    }
                  />
                  Visible
                </label>
                {row.key !== "learning" && (
                  <>
                    <label>
                      Section description
                      <input
                        maxLength={200}
                        value={row.description}
                        onChange={(event) =>
                          update({ description: event.target.value })
                        }
                      />
                    </label>
                    <label>
                      Maximum items
                      <input
                        type="number"
                        min="1"
                        max={
                          row.key === "featured" || row.layout === "split"
                            ? 3
                            : 9
                        }
                        value={row.limit}
                        onChange={(event) =>
                          update({ limit: Number(event.target.value) })
                        }
                      />
                    </label>
                    {!identity && (
                      <label>
                        Layout
                        <select
                          value={row.layout}
                          onChange={(event) => {
                            const selected = (
                              ["inherit", "grid", "list", "split"] as const
                            ).find((value) => value === event.target.value);
                            if (selected)
                              update({
                                layout: selected,
                                limit:
                                  selected === "split"
                                    ? Math.min(3, row.limit)
                                    : row.limit,
                              });
                          }}
                        >
                          <option value="inherit">
                            Inherit existing layout
                          </option>
                          <option value="grid">Card grid</option>
                          <option value="list">Compact list</option>
                          <option value="split">Lead layout</option>
                        </select>
                      </label>
                    )}
                    <p>
                      Source is{" "}
                      {identity
                        ? "eligible identities in this directory"
                        : row.key === "featured" || row.key === "latest"
                          ? "current published articles"
                          : titleCase(row.key) + " publications"}
                      .
                    </p>
                    <label>
                      Selection mode
                      <select
                        value={row.mode}
                        onChange={(event) => {
                          const selected = (
                            [
                              "inherit",
                              "automatic",
                              "manual",
                              "fallback",
                            ] as const
                          ).find((value) => value === event.target.value);
                          if (selected) update({ mode: selected });
                        }}
                      >
                        <option value="inherit">Inherit existing picks</option>
                        <option value="automatic">Automatic</option>
                        <option value="manual">Manual only</option>
                        <option value="fallback">Manual, then automatic</option>
                      </select>
                    </label>
                    {(row.mode === "manual" || row.mode === "fallback") && (
                      <Picker
                        kind={
                          row.key === "teams"
                            ? "team"
                            : row.key === "competitions"
                              ? "competition"
                              : "article"
                        }
                        ids={row.ids}
                        prefix={prefix}
                        limit={9}
                        label="published picks"
                        set={(ids) => update({ ids })}
                      />
                    )}
                  </>
                )}
                <Move
                  index={index}
                  count={home.length}
                  label={row.label}
                  move={(to) => set(reorder(home, index, to))}
                />
                <button
                  type="button"
                  className="a-button"
                  onClick={() => {
                    if (confirm("Remove this homepage module from the draft?"))
                      set(home.filter((item) => item.key !== row.key));
                  }}
                >
                  Remove section
                </button>
              </details>
            );
          })}
          {home.length < homeModules.length && (
            <label>
              Supported section
              <select
                value={home.some((row) => row.key === add) ? "" : add}
                onChange={(event) => {
                  const key = homeModules.find(
                    (item) => item === event.target.value,
                  );
                  if (key) setAdd(key);
                }}
              >
                <option value="">Choose a section</option>
                {homeModules
                  .filter((key) => !home.some((row) => row.key === key))
                  .map((key) => (
                    <option key={key} value={key}>
                      {titleCase(key)}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <button
            className="a-button"
            type="button"
            disabled={home.some((item) => item.key === add)}
            onClick={() => set([...home, makeHome(add)])}
          >
            Add section
          </button>
          <button
            className="a-button"
            type="button"
            onClick={() => {
              if (confirm("Restore inherited homepage sections in the draft?"))
                set(null);
            }}
          >
            Use inherited homepage
          </button>
        </>
      )}
    </fieldset>
  );
}

export function Knowledge({
  config,
  edit,
  prefix,
}: {
  config: Website;
  edit: EditWebsite;
  prefix: string;
}) {
  const data = config.presentation.knowledge;
  if (!data)
    return (
      <fieldset>
        <legend>Knowledge Centre</legend>
        <p>The landing follows its current order and guide settings.</p>
        <button
          className="a-button"
          type="button"
          onClick={() =>
            edit((draft) => {
              draft.presentation.knowledge = initialKnowledge();
            })
          }
        >
          Customize Knowledge Centre
        </button>
      </fieldset>
    );
  function set(
    change: (draft: NonNullable<Presentation["knowledge"]>) => void,
  ) {
    edit((draft) => {
      if (draft.presentation.knowledge) change(draft.presentation.knowledge);
    });
  }
  return (
    <>
      <fieldset>
        <legend>Landing page</legend>
        <label>
          Title
          <input
            value={data.title}
            maxLength={80}
            onChange={(event) =>
              set((d) => {
                d.title = event.target.value;
              })
            }
          />
        </label>
        <label>
          Introduction
          <textarea
            rows={3}
            value={data.intro}
            maxLength={300}
            onChange={(event) =>
              set((d) => {
                d.intro = event.target.value;
              })
            }
          />
        </label>
        <h3>Category links</h3>
        {data.categories.map((row, index) => (
          <div className="site-inline-fields" key={row.key}>
            <label className="site-check">
              <input
                type="checkbox"
                checked={row.enabled}
                onChange={(event) =>
                  set((d) => {
                    d.categories[index].enabled = event.target.checked;
                  })
                }
              />
              {titleCase(row.key)}
            </label>
            <Move
              index={index}
              count={data.categories.length}
              label={titleCase(row.key)}
              move={(to) =>
                set((d) => {
                  d.categories = reorder(d.categories, index, to);
                })
              }
            />
          </div>
        ))}
      </fieldset>
      {data.order.map((key, index) => {
        const item = data[key];
        const label =
          key === "featured"
            ? "Featured guides"
            : key === "topics"
              ? "Explore topics"
              : "Learn in order";
        const max = key === "topics" ? 8 : 6;
        return (
          <fieldset key={key}>
            <legend>{label}</legend>
            <label className="site-check">
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={(event) =>
                  set((d) => {
                    d[key].enabled = event.target.checked;
                  })
                }
              />
              Visible
            </label>
            <label>
              Mode
              <select
                value={item.mode}
                onChange={(event) =>
                  set((d) => {
                    const mode = event.target.value;
                    if (mode === "automatic" || mode === "manual")
                      d[key].mode = mode;
                    if (key === "featured" && mode === "inherit")
                      d.featured.mode = "inherit";
                  })
                }
              >
                {key === "featured" && (
                  <option value="inherit">
                    Inherit Football Explained picks
                  </option>
                )}
                <option value="automatic">Automatic</option>
                <option value="manual">Manual</option>
              </select>
            </label>
            {item.mode !== "inherit" && (
              <label>
                Maximum items
                <input
                  type="number"
                  min="1"
                  max={max}
                  value={item.limit}
                  onChange={(event) =>
                    set((d) => {
                      d[key].limit = Number(event.target.value);
                    })
                  }
                />
              </label>
            )}
            {item.mode === "manual" && (
              <Picker
                label={label.toLowerCase()}
                kind={
                  key === "featured"
                    ? "guide"
                    : key === "topics"
                      ? "topic"
                      : "series"
                }
                ids={item.ids}
                limit={max}
                prefix={prefix}
                set={(ids) =>
                  set((d) => {
                    d[key].ids = ids;
                  })
                }
              />
            )}
            <Move
              label={label}
              index={index}
              count={data.order.length}
              move={(to) =>
                set((d) => {
                  d.order = reorder(d.order, index, to);
                })
              }
            />
          </fieldset>
        );
      })}
    </>
  );
}

export function Directories({
  config,
  edit,
  prefix,
}: {
  config: Website;
  edit: EditWebsite;
  prefix: string;
}) {
  return (
    <>
      <fieldset>
        <legend>Directory highlights</legend>
        <p>
          Highlights appear before unfiltered results. Leagues uses only
          domestic leagues from the competition selection.
        </p>
        {(["competitions", "teams"] as const).map((key) => (
          <section key={key}>
            <h3>Featured {key}</h3>
            <Picker
              label={key}
              kind={key === "teams" ? "team" : "competition"}
              ids={config.presentation.highlights[key]}
              limit={6}
              prefix={prefix}
              set={(ids) =>
                edit((draft) => {
                  draft.presentation.highlights[key] = ids;
                })
              }
            />
          </section>
        ))}
      </fieldset>
      <fieldset>
        <legend>Presentation defaults</legend>
        <label>
          Archive stories
          <select
            value={config.presentation.listings}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "inherit" || value === "grid" || value === "list")
                edit((draft) => {
                  draft.presentation.listings = value;
                });
            }}
          >
            <option value="inherit">Existing archive layout</option>
            <option value="grid">Card grid</option>
            <option value="list">Compact list</option>
          </select>
        </label>
        <label>
          Related articles
          <select
            value={config.presentation.related}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "inherit" || value === "list")
                edit((draft) => {
                  draft.presentation.related = value;
                });
            }}
          >
            <option value="inherit">Existing card grid</option>
            <option value="list">Compact list</option>
          </select>
        </label>
        <p>
          Article type still follows the published category and fixture
          relationship.
        </p>
      </fieldset>
    </>
  );
}

export function Footer({
  config,
  edit,
  prefix,
}: {
  config: Website;
  edit: EditWebsite;
  prefix: string;
}) {
  const groups = config.presentation.footer;
  function set(value: Presentation["footer"]) {
    edit((draft) => {
      draft.presentation.footer = value;
    });
  }
  return (
    <>
      <fieldset>
        <legend>Publication summary</legend>
        <label>
          Footer description
          <textarea
            rows={3}
            value={config.footer}
            maxLength={500}
            onChange={(event) =>
              edit((draft) => {
                draft.footer = event.target.value;
              })
            }
          />
        </label>
      </fieldset>
      <fieldset>
        <legend>Link groups</legend>
        {groups === null ? (
          <button
            className="a-button"
            type="button"
            onClick={() =>
              set([
                {
                  id: id(),
                  label: "Explore",
                  enabled: true,
                  links: config.links
                    .filter(
                      (item) =>
                        item.enabled &&
                        (item.footer ||
                          [
                            "latest",
                            "leagues",
                            "competitions",
                            "teams",
                          ].includes(item.key)),
                    )
                    .map((item) => ({
                      ...newLink(),
                      label: item.label,
                      target: { kind: "route", value: "/" + item.key },
                    })),
                },
                {
                  id: id(),
                  label: "Learn",
                  enabled: true,
                  links: [
                    "/knowledge",
                    "/football-explained",
                    "/category/competition-guides",
                    "/category/football-tactics",
                    "/category/football-history-records",
                    "/topics",
                    "/series",
                  ].map((path) => ({
                    ...newLink(),
                    label: getLabel(path),
                    target: { kind: "route", value: path },
                  })),
                },
                {
                  id: id(),
                  label: "Publication",
                  enabled: true,
                  links: [
                    {
                      ...newLink(),
                      label: "RSS feed",
                      target: { kind: "route", value: "/rss.xml" },
                    },
                  ],
                },
              ])
            }
          >
            Customize groups
          </button>
        ) : (
          <>
            {groups.map((group, index) => {
              function update(change: Partial<typeof group>) {
                set(
                  groups?.map((row) =>
                    row.id === group.id ? { ...row, ...change } : row,
                  ) ?? [],
                );
              }
              return (
                <details key={group.id} open={index === 0 || undefined}>
                  <summary>{group.label}</summary>
                  <label>
                    Group title
                    <input
                      value={group.label}
                      onChange={(event) =>
                        update({ label: event.target.value })
                      }
                    />
                  </label>
                  <label className="site-check">
                    <input
                      type="checkbox"
                      checked={group.enabled}
                      onChange={(event) =>
                        update({ enabled: event.target.checked })
                      }
                    />
                    Visible
                  </label>
                  <Move
                    label={group.label}
                    index={index}
                    count={groups.length}
                    move={(to) => set(reorder(groups, index, to))}
                  />
                  {group.links.map((row, i) => (
                    <section key={row.id} className="site-child">
                      <LinkFields
                        row={row}
                        prefix={prefix}
                        set={(value) =>
                          update({
                            links: group.links.map((link) =>
                              link.id === row.id
                                ? {
                                    ...value,
                                    target: value.target ?? row.target,
                                  }
                                : link,
                            ),
                          })
                        }
                      />
                      <Move
                        label={row.label}
                        index={i}
                        count={group.links.length}
                        move={(to) =>
                          update({ links: reorder(group.links, i, to) })
                        }
                      />
                      <button
                        className="a-button"
                        type="button"
                        onClick={() => {
                          if (
                            confirm("Remove this footer link from the draft?")
                          )
                            update({
                              links: group.links.filter(
                                (item) => item.id !== row.id,
                              ),
                            });
                        }}
                      >
                        Remove link
                      </button>
                    </section>
                  ))}
                  <button
                    className="a-button"
                    type="button"
                    disabled={group.links.length >= 12}
                    onClick={() =>
                      update({
                        links: [
                          ...group.links,
                          {
                            ...newLink(),
                            target: { kind: "route", value: "/latest" },
                          },
                        ],
                      })
                    }
                  >
                    Add link
                  </button>
                  <button
                    className="a-button"
                    type="button"
                    onClick={() => {
                      if (confirm("Remove this footer group from the draft?"))
                        set(groups.filter((row) => row.id !== group.id));
                    }}
                  >
                    Remove group
                  </button>
                </details>
              );
            })}
            <button
              className="a-button"
              type="button"
              disabled={groups.length >= 4}
              onClick={() =>
                set([
                  ...groups,
                  { id: id(), label: "New group", enabled: true, links: [] },
                ])
              }
            >
              Add group
            </button>
            <button
              className="a-button"
              type="button"
              onClick={() => {
                if (confirm("Restore inherited footer groups in the draft?"))
                  set(null);
              }}
            >
              Use inherited footer
            </button>
          </>
        )}
      </fieldset>
      <fieldset>
        <legend>Social profiles</legend>
        {(["youtube", "instagram", "bluesky"] as const).map((platform) => (
          <label key={platform}>
            {titleCase(platform)} profile
            <input
              type="url"
              placeholder={"https://" + socials[platform][0] + "/…"}
              value={
                config.presentation.social.find(
                  (row) => row.platform === platform,
                )?.url ?? ""
              }
              onChange={(event) =>
                edit((draft) => {
                  const url = event.target.value;
                  draft.presentation.social = draft.presentation.social.filter(
                    (row) => row.platform !== platform,
                  );
                  if (url) draft.presentation.social.push({ platform, url });
                })
              }
            />
          </label>
        ))}
      </fieldset>
    </>
  );
}

export function SearchDefaults({
  config, edit, prefix, fieldErrors,
}: { config: Website; edit: EditWebsite; prefix: string; fieldErrors: FieldErrors }) {
  const settings = config.presentation.search ?? { titleSuffix: "", socialImage: null };
  return (
    <fieldset>
      <legend>Publication metadata defaults</legend>
      <label>
        Site title suffix
        <input
          {...fieldFeedback("website-title-suffix", fieldErrors)}
          maxLength={80}
          placeholder={config.name}
          value={settings.titleSuffix}
          onChange={(event) => edit((draft) => {
            draft.presentation.search = { ...settings, titleSuffix: event.target.value };
          })}
        />
      </label>
      <FieldError id="website-title-suffix" errors={fieldErrors} />
      <label>
        Publication description
        <textarea
          {...fieldFeedback("website-description", fieldErrors)}
          maxLength={300}
          value={config.description}
          onChange={(event) => edit((draft) => { draft.description = event.target.value; })}
        />
      </label>
      <FieldError id="website-description" errors={fieldErrors} />
      <Picker
        label="default social image"
        kind="asset"
        ids={settings.socialImage ? [settings.socialImage] : []}
        prefix={prefix}
        limit={1}
        set={(ids) => edit((draft) => {
          draft.presentation.search = { ...settings, socialImage: ids[0] ?? null };
        })}
      />
      <p>Save these settings as part of the Website draft. The deployment indexability policy is configured separately.</p>
    </fieldset>
  );
}
