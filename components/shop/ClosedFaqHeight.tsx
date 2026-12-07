"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A row of a tile ([data-match-tile]) beside an FAQ card ([data-faq-card]). The tile keeps
 * the card's height with every answer closed, so opening answers grows only the card.
 * Without JS (or before it runs) the grid stretches the tile to the closed card anyway.
 * On narrow screens the two stack, and the tile keeps its natural height.
 */
export default function ClosedFaqHeight({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    const tile = root?.querySelector<HTMLElement>("[data-match-tile]");
    const card = root?.querySelector<HTMLElement>("[data-faq-card]");
    if (!root || !tile || !card) return;
    const wide = window.matchMedia("(min-width: 1024px)");

    const measure = () => {
      if (!wide.matches) {
        tile.style.height = "";
        return;
      }
      // The card's height minus what the open answers add to it.
      let height = card.offsetHeight;
      card.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((details) => {
        const summary = details.querySelector("summary");
        const border = parseFloat(getComputedStyle(details).borderTopWidth) || 0;
        height -= details.offsetHeight - (summary?.offsetHeight ?? 0) - border;
      });
      tile.style.height = `${height}px`;
    };

    // The card resizes with the window, late fonts and opened answers; the closed
    // height is worked out again each time.
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    wide.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      wide.removeEventListener("change", measure);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
