"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Inbox,
} from "lucide-react";

export function Dialog({
  title,
  children,
  onClose,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      trigger?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={drawer ? "admin-dialog drawer" : "admin-dialog"}
      onCancel={event=>{event.stopPropagation();onClose();}}
      onClose={event=>{event.stopPropagation();onClose();}}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="dialog-head">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="a-icon"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Menu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node))
        ref.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <details
      ref={ref}
      className="a-menu"
      onToggle={(event) => {
        if (event.currentTarget.open) {
          const box = event.currentTarget.getBoundingClientRect();
          setPosition({
            top: Math.max(
              12,
              Math.min(box.bottom + 5, window.innerHeight - 260),
            ),
            left: Math.max(
              12,
              Math.min(box.right - 230, window.innerWidth - 242),
            ),
          });
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          ref.current?.removeAttribute("open");
          ref.current?.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label={label}>
        <MoreHorizontal size={20} />
      </summary>
      <div
        className="menu-panel"
        onClick={(event) => {
          if ((event.target as Element).closest("button,a")) {
            ref.current?.removeAttribute("open");
            ref.current?.querySelector("summary")?.focus();
          }
        }}
        style={{
          position: "fixed",
          top: position.top,
          left: position.left,
          right: "auto",
          bottom: "auto",
          width: 230,
        }}
      >
        {children}
      </div>
    </details>
  );
}
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="a-empty">
      <Inbox size={24} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Status({
  children,
  good = false,
}: {
  children: ReactNode;
  good?: boolean;
}) {
  return (
    <span className={`a-status ${good ? "good" : ""}`}>
      <span aria-hidden="true" /> {children}
    </span>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="a-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="a-page-header">
      <div>
        <p className="a-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}
export function SearchField({
  value = "",
  placeholder = "Search",
}: {
  value?: string;
  placeholder?: string;
}) {
  return (
    <label className="a-search">
      <Search size={17} aria-hidden="true" />
      <span className="sr-only">{placeholder}</span>
      <input
        name="q"
        defaultValue={value}
        maxLength={80}
        placeholder={placeholder}
      />
    </label>
  );
}
export function Pagination({
  total,
  size,
  page,
  href,
}: {
  total: number;
  size: number;
  page: number;
  href: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <nav className="a-pagination" aria-label="Results pages">
      <span>
        {total
          ? `${Math.min((page - 1) * size + 1, total)}–${Math.min(page * size, total)} of ${total}`
          : "0 results"}
      </span>
      <div>
        {page > 1 && (
          <a href={href(page - 1)}>
            <ChevronLeft size={15} /> Previous
          </a>
        )}
        <span>
          Page {page} of {pages}
        </span>
        {page < pages && (
          <a href={href(page + 1)}>
            Next <ChevronRight size={15} />
          </a>
        )}
      </div>
    </nav>
  );
}
export function Table({
  caption,
  headings,
  children,
}: {
  caption: string;
  headings: string[];
  children: ReactNode;
}) {
  return (
    <div
      className="a-table-wrap"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="a-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {headings.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function LoadingState() {
  return (
    <div
      className="admin-skeleton"
      role="status"
      aria-label="Loading workspace"
    >
      <span />
      <span />
      <span />
      <p>Loading workspace…</p>
    </div>
  );
}
