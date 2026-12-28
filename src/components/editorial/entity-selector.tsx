"use client";
import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
type Item = { id: string; name: string };
export function EntitySelector({
  label,
  kind,
  prefix,
  selected,
  known,
  onChange,
  disabled = false,
}: {
  label: string;
  kind:
    | "tag"
    | "topic"
    | "author"
    | "competition"
    | "team"
    | "fixture"
    | "season"
    | "article";
  prefix: string;
  selected: string[];
  known: Item[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<{ query: string; items: Item[] }>({
    query: "",
    items: [],
  });
  const [extra, setExtra] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const selectedIds = selected.slice(0, 40).join(",");
  const footballKind = [
    "competition",
    "team",
    "fixture",
    "season",
    "article",
  ].includes(kind);
  const matchingRemote = remote.query === query ? remote.items : [];
  const choices = (query || footballKind ? matchingRemote : known)
    .filter((item) => !selected.includes(item.id))
    .slice(0, 20);
  useEffect(() => {
    if (!query && !footballKind) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(
        prefix +
          (footballKind
            ? "/api/football/suggestions?kind="
            : "/api/editorial/suggestions?kind=") +
          kind +
          "&q=" +
          encodeURIComponent(query),
        { signal: controller.signal },
      )
        .then(async (response) => {
          if (!response.ok) throw new Error();
          return response.json();
        })
        .then((result) => {
          if (controller.signal.aborted) return;
          setRemote({ query, items: result });
          setExtra((previous) => [
            ...previous,
            ...result.filter((r: Item) => !previous.some((p) => p.id === r.id)),
          ]);
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setError(
              "Suggestions are unavailable. Retry or choose from existing options.",
            );
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, kind, prefix, footballKind]);
  useEffect(() => {
    if (!footballKind || !selectedIds) return;
    const controller = new AbortController();
    fetch(
      prefix +
        "/api/football/suggestions?kind=" +
        kind +
        "&ids=" +
        encodeURIComponent(selectedIds),
      { signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<Item[]>;
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        setExtra((previous) => [
          ...previous.filter(
            (item) => !result.some((row) => row.id === item.id),
          ),
          ...result,
        ]);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            "Selected names could not be loaded. Retry or open the entity record.",
          );
      });
    return () => controller.abort();
  }, [footballKind, selectedIds, kind, prefix]);
  function select(item: Item) {
    onChange([...selected, item.id]);
    setQuery("");
    setOpen(false);
    setActive(0);
    setError("");
  }
  return (
    <div className="entity-selector">
      <label htmlFor={id}>{label}</label>
      <div className="entity-chips">
        {selected.map((value) => (
          <span key={value}>
            {[...known, ...extra].find((item) => item.id === value)?.name ??
              "Retained association"}
            {!disabled && (
              <button
                type="button"
                aria-label={`Remove ${label.toLowerCase()} ${[...known, ...extra].find((item) => item.id === value)?.name ?? value}`}
                onClick={() => onChange(selected.filter((v) => v !== value))}
              >
                <X size={12} />
              </button>
            )}
          </span>
        ))}
      </div>
      <input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && choices.length > 0}
        aria-controls={id + "-list"}
        aria-activedescendant={
          open && choices.length > 0
            ? id + "-option-" + Math.min(active, choices.length - 1)
            : undefined
        }
        value={query}
        disabled={disabled}
        maxLength={80}
        placeholder={`Find ${label.toLowerCase()}`}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
          setError("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            return;
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((value) => Math.min(value + 1, choices.length - 1));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((value) => Math.max(0, value - 1));
          }
          if (event.key === "Enter" && open && choices.length) {
            event.preventDefault();
            select(choices[Math.max(0, Math.min(active, choices.length - 1))]);
          }
        }}
      />
      {open && choices.length > 0 && (
        <ul
          id={id + "-list"}
          role="listbox"
          aria-label={`${label} suggestions`}
        >
          {choices.map((item, index) => (
            <li
              key={item.id}
              id={id + "-option-" + index}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => select(item)}
            >
              {item.name}
            </li>
          ))}
        </ul>
      )}
      {error && <small role="status">{error}</small>}
    </div>
  );
}
