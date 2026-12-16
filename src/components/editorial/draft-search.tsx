"use client";
import { useEffect, useId, useState } from "react";
export function DraftSearch({
  prefix,
  initial,
}: {
  prefix: string;
  initial: string;
}) {
  const id = useId();
  const [query, setQuery] = useState(initial);
  const [items, setItems] = useState<{ id: string; title: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(prefix + "/api/editorial/articles?q=" + encodeURIComponent(query), {
        signal: controller.signal,
      })
        .then(async (response) => (response.ok ? response.json() : null))
        .then((result) => {
          if (result) setItems(result.rows.slice(0, 8));
        })
        .catch(() => {
          /* The full server-side search form remains available. */
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [prefix, query]);
  const expanded = open && query.trim().length >= 2 && items.length > 0;
  return (
    <div className="entity-selector draft-search">
      <label className="sr-only" htmlFor={id}>
        Search drafts
      </label>
      <input
        id={id}
        name="q"
        type="search"
        maxLength={80}
        placeholder="Search drafts"
        value={query}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={id + "-results"}
        aria-activedescendant={
          expanded && active >= 0 ? id + "-result-" + active : undefined
        }
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(-1);
          setItems([]);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((value) => Math.min(value + 1, items.length - 1));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((value) => Math.max(0, value - 1));
          }
          if (event.key === "Enter" && expanded && active >= 0) {
            event.preventDefault();
            window.location.assign(prefix + "/articles/" + items[active].id);
          }
        }}
      />
      {expanded && (
        <ul id={id + "-results"} role="listbox" aria-label="Matching drafts">
          {items.map((item, index) => (
            <li
              id={id + "-result-" + index}
              key={item.id}
              role="option"
              aria-selected={active === index}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() =>
                window.location.assign(prefix + "/articles/" + item.id)
              }
            >
              {item.title}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
