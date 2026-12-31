"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Menu,
  X,
  ChevronDown,
  Moon,
  Sun,
  Monitor,
  Check,
} from "lucide-react";

export type Destination = { label: string; href: string };
export type Group = Destination & { children?: Destination[] };

export function Masthead({
  brand,
  groups,
  initial,
  search,
}: {
  brand: React.ReactNode;
  groups: Group[];
  initial: string;
  search: string;
}) {
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState(initial);
  useEffect(() => {
    const root = bar.current;
    const nav = root?.querySelector<HTMLElement>(".wide-navigation");
    const wordmark = root?.querySelector<HTMLElement>(".brand");
    if (!root || !nav || !wordmark) return;
    const measure = () => {
      // Reserve the desktop utilities even while the drawer replaces the theme picker.
      const utilityWidth = search ? 88 : 44;
      const required =
        nav.scrollWidth +
        wordmark.getBoundingClientRect().width +
        utilityWidth +
        32;
      root.toggleAttribute("data-narrow", required > root.clientWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(nav);
    observer.observe(wordmark);
    measure();
    document.fonts.ready.then(measure);
    const close = (e: Event) => {
      for (const box of root.querySelectorAll<HTMLDetailsElement>(
        "details[open]",
      )) {
        if (e instanceof KeyboardEvent && e.key === "Escape") {
          e.preventDefault();
          box.open = false;
          box.querySelector("summary")?.focus();
        } else if (
          !(e instanceof KeyboardEvent) &&
          e.target instanceof Node &&
          !box.contains(e.target)
        )
          box.open = false;
      }
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [groups, search]);
  const link = (l: Destination) => (
    <Link
      key={l.href}
      aria-current={
        path === l.href
          ? "page"
          : path.startsWith(l.href + "/")
            ? "location"
            : undefined
      }
      href={l.href}
      prefetch={false}
      onClick={(e) => {
        e.currentTarget.closest("dialog")?.close();
        e.currentTarget.closest("details")?.removeAttribute("open");
      }}
    >
      {l.label}
    </Link>
  );
  const links = groups.map((g) =>
    g.children ? (
      <details key={g.href}>
        <summary
          data-current={g.children.some(
            (l) => path === l.href || path.startsWith(l.href + "/"),
          )}
        >
          {g.label}
          <ChevronDown size={15} />
        </summary>
        <div>{g.children.map(link)}</div>
      </details>
    ) : (
      link(g)
    ),
  );
  const choices = ["system", "light", "dark"].map((value) => (
    <button
      key={value}
      type="button"
      aria-pressed={theme === value}
      onClick={(e) => {
        document.cookie =
          "reader_theme=" +
          value +
          "; Path=/; Max-Age=31536000; SameSite=Lax" +
          (location.protocol === "https:" ? "; Secure" : "");
        e.currentTarget.closest(".reader")?.setAttribute("data-theme", value);
        setTheme(value);
        const box = e.currentTarget.closest("details");
        if (box) {
          box.open = false;
          box.querySelector("summary")?.focus();
        }
      }}
    >
      {value}
      {theme === value && <Check size={16} />}
    </button>
  ));
  return (
    <header className="mast" id="top" tabIndex={-1}>
      <div className="shell bar" ref={bar}>
        {brand}
        <nav className="wide-navigation" aria-label="Publication">
          {links}
        </nav>
        <div className="utility">
          {search && (
            <Link aria-label={search} href="/search">
              <Search />
            </Link>
          )}
          <details className="palette">
            <summary aria-label={"Colour theme: " + theme}>
              {theme === "system" ? (
                <Monitor />
              ) : theme === "dark" ? (
                <Moon />
              ) : (
                <Sun />
              )}
            </summary>
            <div>{choices}</div>
          </details>
        </div>
        <button
          className="open-menu"
          aria-label="Open menu"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu />
        </button>
        <dialog
          ref={drawer}
          aria-label="Site menu"
          onClick={(e) => {
            if (
              e.target === drawer.current &&
              e.clientX < e.currentTarget.getBoundingClientRect().left
            )
              e.currentTarget.close();
          }}
        >
          <button
            className="dismiss"
            aria-label="Close menu"
            onClick={(e) => {
              e.currentTarget.closest("dialog")?.close();
              e.currentTarget.closest("details")?.removeAttribute("open");
            }}
          >
            <X />
          </button>
          <nav aria-label="Mobile publication">{links}</nav>
          <fieldset>
            <legend>Colour theme</legend>
            {choices}
          </fieldset>
        </dialog>
        <noscript>
          <details className="static-navigation">
            <summary>Menu</summary>
            {groups.flatMap((g) => g.children ?? [g]).map(link)}
          </details>
        </noscript>
      </div>
    </header>
  );
}
