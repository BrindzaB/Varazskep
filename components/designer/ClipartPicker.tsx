"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Clipart } from "@/lib/services/clipart";

// The motif library, inline in the designer's tool panel: category capsules over a grid.
// The list is fetched once per page load and kept for later openings of the panel.
// On desktop the panel covers the canvas card and the grid takes its free height.

let cache: Clipart[] | null = null;

interface ClipartPickerProps {
  onSelect: (svgUrl: string, darkSvgUrl: string | null) => void;
}

export default function ClipartPicker({ onSelect }: ClipartPickerProps) {
  const [items, setItems] = useState<Clipart[]>(cache ?? []);
  const [loading, setLoading] = useState(cache === null);
  const [failed, setFailed] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  useEffect(() => {
    if (cache) return;
    fetch("/api/clipart")
      .then((res) => res.json())
      .then((data: Clipart[]) => {
        cache = data;
        setItems(data);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  // Categories in the API's order (category, then name).
  const categories = Array.from(new Set(items.map((item) => item.category)));
  const category = activeCategory ?? categories[0] ?? null;
  const visibleItems = category
    ? items.filter((item) => item.category === category)
    : items;

  if (loading) return <p className="py-8 text-center text-sm text-muted">Betöltés…</p>;
  if (failed) {
    return (
      <p className="py-8 text-center text-sm text-muted">
        Nem sikerült betölteni a mintákat.
      </p>
    );
  }
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">Nincs elérhető minta.</p>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {categories.length > 1 && (
        <CategoryScroller
          categories={categories}
          active={category}
          onChange={setActiveCategory}
        />
      )}
      {/* Phones and tablets: the grid is a square window onto the motifs, so exactly
          2×2 or 3×3 tiles show at a time and the rest scroll; the square takes the panel's
          free height and is centred across its width. Desktop: the wide panel fills with
          as many large tiles per row as fit, and scrolls down. */}
      <div className="mt-3 sm:flex sm:min-h-0 sm:flex-1 sm:justify-center">
        <ul className="grid aspect-square w-full grid-cols-2 content-start gap-2 overflow-y-auto sm:h-full sm:w-auto sm:max-w-full sm:grid-cols-3 sm:gap-3 lg:aspect-auto lg:w-full lg:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] lg:gap-4 lg:pr-1 2xl:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
        {visibleItems.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item.svgUrl, item.darkSvgUrl ?? null)}
              title={item.name}
              aria-label={item.name}
              className="flex aspect-square w-full items-center justify-center rounded-2xl bg-surface p-[12%] lg:rounded-[22px] transition-shadow hover:shadow-[inset_0_0_0_2px_#0fa0e4]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.svgUrl} alt="" className="h-full w-full object-contain" />
            </button>
          </li>
        ))}
        </ul>
      </div>
    </div>
  );
}

// ── Category row ─────────────────────────────────────────────────────────────────

interface CategoryScrollerProps {
  categories: string[];
  active: string | null;
  onChange: (category: string) => void;
}

// One row of capsules that scrolls sideways: touch swipes it, a mouse wheel scrolls it
// horizontally, and arrow buttons appear at whichever edge has more categories behind it.
function CategoryScroller({ categories, active, onChange }: CategoryScrollerProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 1);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateEdges();

    // A vertical wheel turns into horizontal scrolling; React's onWheel is passive and
    // cannot stop the page from scrolling as well, hence the native listener.
    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    el.addEventListener("scroll", updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    return () => {
      el.removeEventListener("wheel", handleWheel);
      el.removeEventListener("scroll", updateEdges);
      observer.disconnect();
    };
  }, [updateEdges]);

  const scrollBy = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.7, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={(e) => {
              onChange(cat);
              e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
            aria-pressed={cat === active}
            className={`h-8 flex-none whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
              cat === active
                ? "bg-brand-blue text-white"
                : "bg-surface text-muted hover:text-charcoal-dark"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>
      {canLeft && <EdgeArrow side="left" onClick={() => scrollBy(-1)} />}
      {canRight && <EdgeArrow side="right" onClick={() => scrollBy(1)} />}
    </div>
  );
}

function EdgeArrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const left = side === "left";
  return (
    <div
      className={`pointer-events-none absolute inset-y-0 flex items-start ${
        left
          ? "-left-1 bg-gradient-to-r pr-6"
          : "-right-1 justify-end bg-gradient-to-l pl-6"
      } from-white from-60% to-transparent`}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={left ? "Előző kategóriák" : "További kategóriák"}
        className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full bg-white text-charcoal-dark shadow-[0_0_0_1px_rgb(16_24_40/0.08),0_2px_6px_rgb(16_24_40/0.12)] transition-colors hover:text-brand-blue"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            d={left ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
            stroke="currentColor"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
