"use client";
import { useState } from "react";
import { settingsSchema, titleCase, type Settings } from "@/lib/publication";
import { Feedback, useCommand } from "@/components/admin/workspace";

export function SiteEditor({
  initial,
  version,
  prefix,
}: {
  initial: Settings;
  version: number;
  prefix: string;
}) {
  const [config, set] = useState(initial);
  const [preview, show] = useState(false);
  const command = useCommand(prefix);
  function change(edit: (draft: Settings) => void) {
    const draft = structuredClone(config);
    edit(draft);
    set(draft);
    show(false);
  }
  function move(
    group: "sections" | "links" | "pages",
    index: number,
    label: string,
  ) {
    return [-1, 1].map((step) => (
      <button
        className="a-button"
        key={step}
        type="button"
        disabled={!config[group][index + step]}
        onClick={() =>
          change((draft) => {
            const rows = draft[group];
            [rows[index], rows[index + step]] = [
              rows[index + step],
              rows[index],
            ];
          })
        }
      >
        {step < 0 ? "Move up" : "Move down"} · {label}
      </button>
    ));
  }
  const checked = settingsSchema.safeParse(config);
  return (
    <form
      className="site-controls"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!checked.success) return;
        if (!preview) {
          show(true);
          return;
        }
        await command.send("site", { version, config: checked.data });
      }}
    >
      <h1>Publication settings</h1>
      <p>
        Changes go live after preview and confirmation. Reload to discard
        unsaved changes.
      </p>
      {(["name", "tagline", "description", "footer"] as const).map((key) => (
        <label key={key}>
          {titleCase(key)}
          <input
            value={config[key]}
            onChange={(e) => change((d) => (d[key] = e.target.value))}
          />
        </label>
      ))}
      <label>
        Accent
        <select
          value={config.accent}
          onChange={(e) => {
            const value = e.target.value;
            if (value === "blue" || value === "green" || value === "indigo")
              change((d) => (d.accent = value));
          }}
        >
          <option>blue</option>
          <option>green</option>
          <option>indigo</option>
        </select>
      </label>
      {(["sections", "links", "pages"] as const).map((group) => (
        <section key={group}>
          <h2>{titleCase(group)}</h2>
          {config[group].map((row, i) => (
            <details key={row.key}>
              <summary>
                {row.label} ·{" "}
                {row.enabled
                  ? "Visible"
                  : "body" in row && !row.body
                    ? "Completion required"
                    : "Hidden"}
              </summary>
              <p>{row.key}</p>
              <label>
                Label
                <input
                  value={row.label}
                  onChange={(e) =>
                    change((d) => (d[group][i].label = e.target.value))
                  }
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(e) =>
                    change((d) => (d[group][i].enabled = e.target.checked))
                  }
                />{" "}
                Visible
              </label>
              {"description" in row && (
                <label>
                  Description
                  <input
                    value={row.description}
                    onChange={(e) =>
                      change((d) => {
                        const target = d[group][i];
                        if ("description" in target)
                          target.description = e.target.value;
                      })
                    }
                  />
                </label>
              )}
              {"footer" in row && (
                <label>
                  <input
                    type="checkbox"
                    checked={row.footer}
                    onChange={(e) =>
                      change((d) => (d.links[i].footer = e.target.checked))
                    }
                  />{" "}
                  Footer instead of header
                </label>
              )}
              {"body" in row && (
                <label>
                  Approved plain text
                  <textarea
                    rows={9}
                    value={row.body}
                    onChange={(e) =>
                      change((d) => (d.pages[i].body = e.target.value))
                    }
                  />
                </label>
              )}
              {"limit" in row && (
                <>
                  <label>
                    Item limit
                    <input
                      type="number"
                      min={1}
                      max={9}
                      value={row.limit}
                      onChange={(e) =>
                        change(
                          (d) => (d.sections[i].limit = Number(e.target.value)),
                        )
                      }
                    />
                  </label>
                  <label>
                    Layout
                    <select
                      value={row.layout}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (
                          value === "list" ||
                          value === "grid" ||
                          value === "split"
                        )
                          change((d) => (d.sections[i].layout = value));
                      }}
                    >
                      <option>grid</option>
                      <option>list</option>
                      <option>split</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={row.manual}
                      onChange={(e) =>
                        change((d) => (d.sections[i].manual = e.target.checked))
                      }
                    />{" "}
                    Prioritize selected items
                  </label>
                  <label>
                    Preferred slugs, comma separated
                    <input
                      value={row.slugs}
                      onChange={(e) =>
                        change((d) => (d.sections[i].slugs = e.target.value))
                      }
                    />
                  </label>
                </>
              )}
              {move(group, i, row.label)}
            </details>
          ))}
        </section>
      ))}
      {!checked.success && (
        <p role="alert">
          {checked.error.issues
            .map((issue) => issue.path.join(".") + " " + issue.message)
            .join(" · ")}
        </p>
      )}
      {preview && (
        <section aria-live="polite">
          <h2>Configuration preview · {config.name}</h2>
          <p>{config.tagline}</p>
          <p>
            Menu ·{" "}
            {config.links
              .filter((l) => l.enabled && !l.footer)
              .map((l) => l.label)
              .join(" / ")}
          </p>
          {config.sections
            .filter((s) => s.enabled)
            .map((s) => (
              <p key={s.key}>
                {s.label} · {s.layout} · up to {s.limit} ·{" "}
                {s.manual ? s.slugs : "automatic"}
              </p>
            ))}
          <p>{config.footer}</p>
          {config.pages
            .filter((p) => p.enabled)
            .map((p) => (
              <div key={p.key}>
                <h3>{p.label}</h3>
                <p>{p.body}</p>
              </div>
            ))}
        </section>
      )}
      <Feedback command={command} />
      <button className="a-button" disabled={!checked.success || command.busy}>
        {preview ? "Apply to public website" : "Preview changes"}
      </button>
    </form>
  );
}
