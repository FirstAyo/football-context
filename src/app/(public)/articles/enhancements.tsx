"use client";

import { useEffect } from "react";

export function ReadingEnhancements({
  trackProgress,
}: {
  trackProgress: boolean;
}) {
  useEffect(() => {
    const body = document.getElementById("article-prose");
    const bar = document.getElementById("article-progress");
    if (!body) return;
    const headings = Array.from(
      body.querySelectorAll<HTMLElement>("h2[id], h3[id]"),
    );
    const links = Array.from(
      document.querySelectorAll<HTMLAnchorElement>("[data-reading-toc] a"),
    );
    const targets = links.map((link) => ({
      link,
      id: decodeURIComponent(link.hash.slice(1)),
    }));
    // Collapse the mobile contents before native fragment navigation calculates
    // the scroll position. A reload renders the disclosure closed as well.
    const closeContents = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.currentTarget;
      if (link instanceof HTMLAnchorElement) {
        const disclosure = link.closest<HTMLDetailsElement>(".reading-mobile-toc");
        if (disclosure) disclosure.open = false;
      }
    };
    for (const link of links) link.addEventListener("click", closeContents);
    const tables = Array.from(
      body.querySelectorAll<HTMLElement>("[data-table-scroll]"),
    );
    let frame = 0;
    let active: string | undefined;
    function draw() {
      frame = 0;
      if (!body) return;
      const rect = body.getBoundingClientRect();
      if (bar) {
        const distance = Math.max(1, rect.height - innerHeight * 0.6);
        const fraction = Math.min(
          1,
          Math.max(0, (innerHeight * 0.32 - rect.top) / distance),
        );
        bar.style.transform = "scaleX(" + fraction + ")";
        bar.hidden = fraction === 0 || rect.bottom <= 0;
      }
      const current =
        headings.findLast(
          (heading) => heading.getBoundingClientRect().top <= 140,
        )?.id ?? headings[0]?.id;
      if (current !== active) {
        for (const { link, id } of targets) {
          if (id === current) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        }
        active = current;
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      for (const table of tables) {
        const overflow = table.scrollWidth > table.clientWidth + 1;
        table.dataset.overflow = String(overflow);
        table.tabIndex = overflow ? 0 : -1;
      }
      schedule();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(body);
    for (const wrapper of tables) {
      observer.observe(wrapper);
      const table = wrapper.querySelector("table");
      if (table) observer.observe(table);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    resize();
    return () => {
      for (const link of links) link.removeEventListener("click", closeContents);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, []);
  return trackProgress ? (
    <span
      id="article-progress"
      className="reading-progress"
      aria-hidden="true"
      hidden
    />
  ) : null;
}
