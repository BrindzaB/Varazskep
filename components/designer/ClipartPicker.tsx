"use client";

import { useEffect, useState } from "react";
import type { Clipart } from "@/lib/services/clipart";

// The motif library, inline in the designer's tool panel: category capsules over a grid.
// The list is fetched once per page load and kept for later openings of the panel.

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
        Nem sikerült betölteni a motívumokat.
      </p>
    );
  }
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">Nincs elérhető motívum.</p>;
  }

  return (
    <div>
      {categories.length > 1 && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              aria-pressed={cat === category}
              className={`h-8 flex-none whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                cat === category
                  ? "bg-brand-blue text-white"
                  : "bg-surface text-muted hover:text-charcoal-dark"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-3 grid max-h-[320px] grid-cols-4 gap-2 overflow-y-auto">
        {visibleItems.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item.svgUrl, item.darkSvgUrl ?? null)}
              title={item.name}
              aria-label={item.name}
              className="flex aspect-square w-full items-center justify-center rounded-2xl bg-surface p-[16%] transition-shadow hover:shadow-[inset_0_0_0_2px_#0fa0e4]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.svgUrl} alt="" className="h-full w-full object-contain" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
