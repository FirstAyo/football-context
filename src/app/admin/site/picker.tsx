"use client";
import { useEffect, useState } from "react";
import type { Reference, ReferenceKind } from "@/server/website-targets";

export function Move({
  index,
  count,
  label,
  move,
}: {
  index: number;
  count: number;
  label: string;
  move: (index: number) => void;
}) {
  return (
    <span className="site-order">
      <button
        className="a-button"
        type="button"
        disabled={index === 0}
        onClick={() => move(index - 1)}
        aria-label={"Move " + label + " up"}
      >
        ↑
      </button>
      <button
        className="a-button"
        type="button"
        disabled={index === count - 1}
        onClick={() => move(index + 1)}
        aria-label={"Move " + label + " down"}
      >
        ↓
      </button>
    </span>
  );
}
export function reorder<T>(items: T[], from: number, to: number) {
  const result = items.slice();
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}

export function Picker({
  kind,
  ids,
  label,
  limit,
  prefix,
  set,
}: {
  kind: ReferenceKind;
  ids: string[];
  label: string;
  limit: number;
  prefix: string;
  set: (ids: string[]) => void;
}) {
  const [open, show] = useState(false);
  const [q, search] = useState("");
  const [page, setPage] = useState(1);
  const [results, store] = useState<Reference[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState("");
  const encoded = ids.join(",");
  useEffect(() => {
    if (!encoded) return;
    const abort = new AbortController();
    const query = new URLSearchParams({ kind });
    encoded.split(",").forEach((id) => query.append("id", id));
    fetch(prefix + "/api/site?" + query, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data: { items: Reference[] } = await response.json();
        setLabels((previous) => ({
          ...previous,
          ...Object.fromEntries(
            data.items.map((item) => [item.id, item.label]),
          ),
        }));
      })
      .catch(() => {});
    return () => abort.abort();
  }, [kind, prefix, encoded]);
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    const wait = setTimeout(() => {
      setStatus("Searching…");
      fetch(
        prefix +
          "/api/site?" +
          new URLSearchParams({ kind, q, page: String(page) }),
        { signal: abort.signal },
      )
        .then(async (response) => {
          if (!response.ok) throw Error();
          const data: { items: Reference[]; more: boolean } =
            await response.json();
          store(data.items);
          setMore(data.more);
          setStatus(data.items.length ? "" : "No eligible results.");
        })
        .catch(() => {
          if (!abort.signal.aborted) {
            store([]);
            setMore(false);
            setStatus("Could not load eligible choices.");
          }
        });
    }, 260);
    return () => {
      clearTimeout(wait);
      abort.abort();
    };
  }, [kind, open, page, prefix, q]);
  return (
    <div className="site-picker">
      {ids.length > 0 && (
        <ol aria-label={label}>
          {ids.map((id, index) => (
            <li key={id}>
              <span>{labels[id] ?? "Unavailable or loading selection"}</span>
              <Move
                index={index}
                count={ids.length}
                label={labels[id] ?? "selection " + (index + 1)}
                move={(to) => set(reorder(ids, index, to))}
              />
              <button
                className="a-button"
                type="button"
                onClick={() => set(ids.filter((item) => item !== id))}
                aria-label={
                  "Remove " + (labels[id] ?? "selection " + (index + 1))
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}
      <button
        className="a-button"
        type="button"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        {open ? "Close " + label : "Choose " + label}
      </button>
      {open && (
        <div className="site-picker-panel">
          <label>
            Find {label}
            <input
              type="search"
              maxLength={100}
              value={q}
              onChange={(event) => {
                search(event.target.value);
                setPage(1);
              }}
            />
          </label>
          {status && <p role="status">{status}</p>}
          {results.map((item) => (
            <button
              className="a-button"
              key={item.id}
              type="button"
              disabled={
                ids.includes(item.id) || (limit > 1 && ids.length >= limit)
              }
              onClick={() => {
                setLabels((previous) => ({
                  ...previous,
                  [item.id]: item.label,
                }));
                set(limit === 1 ? [item.id] : [...ids, item.id]);
                if (limit === 1) show(false);
              }}
            >
              {item.label}
            </button>
          ))}
          {page > 1 && (
            <button
              className="a-button"
              type="button"
              onClick={() => setPage(page - 1)}
            >
              Previous choices
            </button>
          )}
          {more && (
            <button
              className="a-button"
              type="button"
              onClick={() => setPage(page + 1)}
            >
              More choices
            </button>
          )}
        </div>
      )}
    </div>
  );
}
