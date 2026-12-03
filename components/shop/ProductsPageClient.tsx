"use client";

import { useState, useMemo, useEffect } from "react";
import MalfiniProductCard from "@/components/shop/MalfiniProductCard";
import ProductCard from "@/components/shop/ProductCard";
import CategoryIcon from "@/components/shop/CategoryIcon";
import type { MalfiniProduct } from "@/lib/malfini/types";
import type { ProductWithVariants } from "@/lib/services/product";
import { getMinPrice } from "@/lib/utils/format";
import {
  DEFAULT_CATEGORY_ICON,
  MALFINI_CATEGORY_ICONS,
  type CategoryIconKey,
} from "@/lib/shop/categoryIcons";
import {
  MALFINI_CATEGORY_LABELS,
  MALFINI_CATEGORY_ORDER,
  malfiniCategoryKey,
  malfiniCategoryLabel,
} from "@/lib/malfini/categoryConfig";
import {
  matchesSearch,
  sortProducts,
  type ProductSort,
} from "@/lib/shop/productList";

export type ClothingProduct = MalfiniProduct & { minPrice: number };

type GenderFilter = "Összes" | "Férfi" | "Női" | "Gyerek";

const GENDER_FILTERS: GenderFilter[] = ["Összes", "Férfi", "Női", "Gyerek"];

// Which UI gender labels each Malfini genderCode matches.
const GENDER_MATCH: Record<string, GenderFilter[]> = {
  GENTS: ["Férfi"],
  LADIES: ["Női"],
  KIDS: ["Gyerek"],
  UNISEX: ["Férfi", "Női"],
  "GENTS/KIDS": ["Férfi", "Gyerek"],
  "UNISEX/KIDS": ["Férfi", "Női", "Gyerek"],
};

const ALL_KEY = "__all__";

// A category tab. Local tabs come from Product.category (admin-editable);
// Malfini tabs from malfiniCategoryKey(). `code` holds the value to filter by.
interface CategoryTab {
  key: string;
  label: string;
  kind: "all" | "malfini" | "local";
  code?: string;
  icon: CategoryIconKey;
}

const PAGE_SIZE = 30;

// Shared by the search box and the sort select so the two match side by side.
const FIELD_CLASS =
  "h-10 w-full rounded-lg border border-border-light bg-white text-sm text-charcoal focus:border-brand-blue focus:outline-none";

interface Props {
  clothingProducts: ClothingProduct[];
  localProducts: ProductWithVariants[];
  // "malfini:<code>" | "local:<productId>", in display order (lib/services/popular.ts).
  popularKeys: string[];
  // Admin-assigned pictograms of the local categories, by category name.
  categoryIcons: Record<string, CategoryIconKey>;
}

type ListItem =
  | { type: "malfini"; product: ClothingProduct }
  | { type: "local"; product: ProductWithVariants };

function itemKey(item: ListItem): string {
  return item.type === "malfini"
    ? `malfini:${item.product.code}`
    : `local:${item.product.id}`;
}

function itemPrice(item: ListItem): number {
  return item.type === "malfini"
    ? item.product.minPrice
    : getMinPrice(item.product.variants);
}

// What the search box matches against: the name, plus the category so that "póló" also
// finds Malfini products named only by their model ("Basic", "Heavy").
function searchFields(item: ListItem): string[] {
  return item.type === "malfini"
    ? [item.product.name, malfiniCategoryLabel(item.product)]
    : [item.product.name, item.product.category ?? ""];
}

function matchesFilters(
  item: ListItem,
  tab: CategoryTab,
  gender: GenderFilter,
  query: string,
): boolean {
  if (item.type === "malfini") {
    // Clothing — shown under "Összes" and Malfini category tabs.
    if (tab.kind === "local") return false;
    if (tab.kind === "malfini" && malfiniCategoryKey(item.product) !== tab.code)
      return false;
    if (gender !== "Összes") {
      const matches = GENDER_MATCH[item.product.genderCode ?? ""] ?? [];
      if (!matches.includes(gender)) return false;
    }
  } else {
    // Local — shown under "Összes" and local category tabs.
    if (tab.kind === "malfini") return false;
    if (tab.kind === "local" && item.product.category !== tab.code) return false;
  }
  return matchesSearch(searchFields(item), query);
}

export default function ProductsPageClient({
  clothingProducts,
  localProducts,
  popularKeys,
  categoryIcons,
}: Props) {
  const [gender, setGender] = useState<GenderFilter>("Összes");
  const [categoryKey, setCategoryKey] = useState<string>(ALL_KEY);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ProductSort>("name");
  const [page, setPage] = useState(0);

  // Build the tab list: "Összes" + Malfini categories (fixed order) + local
  // categories derived from Product.category (in DB order).
  const tabs = useMemo<CategoryTab[]>(() => {
    const list: CategoryTab[] = [
      { key: ALL_KEY, label: "Összes", kind: "all", icon: "all" },
    ];

    const clothingCats = new Set(clothingProducts.map(malfiniCategoryKey));
    for (const code of MALFINI_CATEGORY_ORDER) {
      if (clothingCats.has(code)) {
        list.push({
          key: `m:${code}`,
          label: MALFINI_CATEGORY_LABELS[code] ?? code,
          kind: "malfini",
          code,
          icon: MALFINI_CATEGORY_ICONS[code] ?? DEFAULT_CATEGORY_ICON,
        });
      }
    }

    const localCats = Array.from(
      new Set(
        localProducts
          .map((p) => p.category)
          .filter((c): c is string => Boolean(c)),
      ),
    );
    for (const cat of localCats) {
      list.push({
        key: `l:${cat}`,
        label: cat,
        kind: "local",
        code: cat,
        icon: categoryIcons[cat] ?? DEFAULT_CATEGORY_ICON,
      });
    }

    return list;
  }, [clothingProducts, localProducts, categoryIcons]);

  const selectedTab = tabs.find((t) => t.key === categoryKey) ?? tabs[0];

  const allItems = useMemo<ListItem[]>(
    () => [
      ...clothingProducts.map((p) => ({ type: "malfini" as const, product: p })),
      ...localProducts.map((p) => ({ type: "local" as const, product: p })),
    ],
    [clothingProducts, localProducts],
  );

  // The gender filter only applies to clothing: under a local category tab it is off,
  // so the counts and the list ignore it there.
  const effectiveGender: GenderFilter =
    selectedTab.kind === "local" ? "Összes" : gender;

  const filtered = useMemo<ListItem[]>(() => {
    const items = allItems.filter((item) =>
      matchesFilters(item, selectedTab, effectiveGender, query),
    );
    return sortProducts(items, sort, (i) => i.product.name, itemPrice);
  }, [allItems, effectiveGender, selectedTab, query, sort]);

  // Products per tile under the current gender and search, so the shelf shows where
  // there is anything to find.
  const tabCounts = useMemo<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const tab of tabs) {
      const tabGender = tab.kind === "local" ? "Összes" : gender;
      counts[tab.key] = allItems.filter((item) =>
        matchesFilters(item, tab, tabGender, query),
      ).length;
    }
    return counts;
  }, [tabs, allItems, gender, query]);

  // Popular products in the admin's order; a key whose product is no longer listed
  // (inactive, removed, out of the designer catalogue) is skipped.
  const popularItems = useMemo<ListItem[]>(() => {
    const byKey = new Map(allItems.map((item) => [itemKey(item), item]));
    return popularKeys.flatMap((key) => {
      const item = byKey.get(key);
      return item ? [item] : [];
    });
  }, [allItems, popularKeys]);

  // Reset to page 0 whenever filters, search or sort change.
  useEffect(() => {
    setPage(0);
  }, [gender, categoryKey, query, sort]);

  // Shown whenever there is clothing; under a local category it stays in place but is
  // switched off, so the toolbar does not jump around between tiles.
  const showGenderFilter = clothingProducts.length > 0;
  const genderDisabled = selectedTab.kind === "local";

  // The popular box belongs to the unfiltered first page only — once the customer
  // narrows the list down, it would just repeat products they did not ask for.
  const showPopular =
    popularItems.length > 0 &&
    selectedTab.kind === "all" &&
    gender === "Összes" &&
    query.trim() === "" &&
    page === 0;

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <>
      {tabs.length > 2 && (
        // The "shelf": one row of category tiles, scrolled sideways (with snap) when
        // they do not fit, so new admin categories never break the layout. Vertical
        // padding leaves room for the hover lift inside the scroll box.
        <div className="-mx-1 mb-4 grid snap-x snap-mandatory auto-cols-[minmax(6.5rem,1fr)] grid-flow-col gap-2.5 overflow-x-auto px-1 pb-2 pt-1 [scrollbar-width:none] sm:auto-cols-[minmax(7rem,1fr)]">
          {tabs.map((tab) => {
            const active = categoryKey === tab.key;
            const count = tabCounts[tab.key] ?? 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategoryKey(tab.key)}
                aria-pressed={active}
                className={`group flex snap-start flex-col items-center gap-1.5 rounded-xl px-2.5 pb-3 pt-3.5 text-center transition duration-150 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue ${
                  active
                    ? "bg-brand-blue text-white [--icon-fill:theme(colors.white)]"
                    : "bg-off-white text-charcoal-dark ring-1 ring-inset ring-border-light [--icon-fill:#9fd9f4] hover:ring-brand-blue/50"
                }`}
              >
                <CategoryIcon
                  icon={tab.icon}
                  className={`h-10 w-10 sm:h-12 sm:w-12 ${active ? "text-[#0b3d57]" : "text-charcoal-dark"}`}
                />
                <span className="text-sm font-semibold leading-tight">
                  {tab.label}
                </span>
                <span
                  className={`text-xs ${active ? "text-white/85" : "text-muted"}`}
                >
                  {count} termék
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Gender filter + search + sort row */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {showGenderFilter && (
          // Segmented control: the chosen option is a raised white "key" on a grey track.
          <div
            role="group"
            aria-label="Kinek?"
            title={
              genderDisabled ? "Ebben a kategóriában nincs nemek szerinti szűrés" : undefined
            }
            className={`inline-flex rounded-xl bg-border-light/70 p-1 transition-opacity ${
              genderDisabled ? "pointer-events-none opacity-40" : ""
            }`}
          >
            {GENDER_FILTERS.map((g) => {
              const active = gender === g && !genderDisabled;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  disabled={genderDisabled}
                  aria-pressed={active}
                  className={`h-8 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-white text-charcoal-dark shadow-sm"
                      : "text-muted hover:text-charcoal-dark"
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex w-full flex-1 flex-wrap items-center gap-3 sm:w-auto">
          <label className="relative min-w-[14rem] flex-1">
            <span className="sr-only">Keresés terméknévre</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Keresés terméknévre…"
              className={`${FIELD_CLASS} pl-9 pr-3`}
            />
          </label>
          {/* Native select chrome differs per browser — drawn by hand so it matches
              the search box in height, border and rounding. */}
          <label className="relative w-full sm:w-56">
            <span className="sr-only">Rendezés</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as ProductSort)}
              className={`${FIELD_CLASS} cursor-pointer appearance-none pl-3 pr-9`}
            >
              <option value="name">Név szerint (A–Z)</option>
              <option value="price-asc">Ár szerint növekvő</option>
              <option value="price-desc">Ár szerint csökkenő</option>
            </select>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </label>
        </div>
      </div>

      {showPopular && (
        <section className="mb-8 rounded border-2 border-brand-blue p-3 sm:p-5">
          <h2 className="mb-4 text-lg font-bold uppercase text-brand-blue">
            Népszerű termékek
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {popularItems.map((item) => (
              <ProductListCard key={itemKey(item)} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Product grid */}
      {filtered.length === 0 ? (
        <p className="py-16 text-center text-muted">
          {query.trim()
            ? `Nincs a(z) „${query.trim()}” keresésnek megfelelő termék.`
            : "Nincs termék a kiválasztott szűrőknek megfelelően."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {pageItems.map((item) => (
              <ProductListCard key={itemKey(item)} item={item} />
            ))}
          </div>

          {/* Pagination */}
          {pageCount > 1 && (
            <div className="mt-10 flex flex-wrap justify-center gap-2">
              {Array.from({ length: pageCount }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i)}
                  className={`h-9 w-9 rounded border text-sm font-medium transition-colors ${
                    page === i
                      ? "border-brand-blue bg-brand-blue text-white"
                      : "border-border-light text-charcoal hover:border-brand-blue hover:text-brand-blue"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function ProductListCard({ item }: { item: ListItem }) {
  return item.type === "malfini" ? (
    <MalfiniProductCard product={item.product} minPrice={item.product.minPrice} />
  ) : (
    <ProductCard product={item.product} />
  );
}
