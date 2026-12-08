"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import MalfiniProductCard from "@/components/shop/MalfiniProductCard";
import ProductCard from "@/components/shop/ProductCard";
import CategoryIcon from "@/components/shop/CategoryIcon";
import type { MalfiniProductCard as MalfiniCard } from "@/lib/malfini/card";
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
  PRODUCTS_CATEGORY_PARAM,
  sortProducts,
  type ProductSort,
} from "@/lib/shop/productList";
import { GENDER_FILTERS, matchesGender, type GenderFilter } from "@/lib/shop/gender";

export type ClothingProduct = MalfiniCard & { minPrice: number };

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
    if (!matchesGender(item.product.genderCode, gender)) return false;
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

  // ?kategoria=<code> (the detail page's breadcrumb) opens the page on that tab. Read on
  // the client: the page is statically rendered, so the server never sees the query.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get(PRODUCTS_CATEGORY_PARAM);
    const tab = code ? tabs.find((t) => t.code === code) : undefined;
    if (tab) setCategoryKey(tab.key);
  }, [tabs]);

  // Picking a tab rewrites the query in place (no history entry), so Back from a product
  // returns to the tab it was opened from.
  const selectCategory = useCallback((tab: CategoryTab) => {
    setCategoryKey(tab.key);
    const url = new URL(window.location.href);
    if (tab.code) url.searchParams.set(PRODUCTS_CATEGORY_PARAM, tab.code);
    else url.searchParams.delete(PRODUCTS_CATEGORY_PARAM);
    window.history.replaceState(null, "", url);
  }, []);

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
      {/* Blue hero band: title, the order-form link and the round category buttons. */}
      <div className="relative overflow-hidden bg-brand-blue px-4 pb-16 pt-8 text-white">
        {/* Diagonal wedges from the logo's shapes in the band's lower right corner (wide
            screens), under the order-form link and right of the category buttons. */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[420px] bg-white/[0.12] [clip-path:polygon(100%_28%,100%_100%,10%_100%)] xl:block 2xl:w-[560px]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[240px] bg-brand-violet [clip-path:polygon(100%_48%,100%_100%,30%_100%)] xl:block 2xl:w-[320px]"
        />
        <div className="relative mx-auto max-w-wide">
          <div className="grid grid-cols-1 items-center gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <h1 className="text-[2rem] font-extrabold text-white leading-tight tracking-tight sm:text-5xl">
              Válassz terméket
            </h1>
            {/* Alternative for larger (typically corporate) orders — kept secondary
                to the designer on purpose. On phones it goes under the subtitle. */}
            <Link
              href="/megrendelo-lap"
              className="row-start-3 justify-self-start whitespace-nowrap rounded-full bg-white px-[18px] py-2.5 text-sm font-bold text-brand-violet transition-colors hover:bg-white/90 sm:row-start-auto"
            >
              Rendelés megrendelő lapon
            </Link>
            <p className="text-white/85 sm:col-span-2">
              {filtered.length} termék, egyedi nyomtatással
            </p>
          </div>

          {tabs.length > 2 && (
            // Phones: one sideways-scrolling row. Tablets: rows of four. Desktop: one
            // row, every button the same width.
            <div className="-mr-4 mt-7 flex snap-x snap-mandatory gap-1 overflow-x-auto pr-4 [scrollbar-width:none] sm:mr-0 sm:grid sm:grid-cols-4 sm:gap-x-2 sm:gap-y-[18px] sm:overflow-visible sm:pr-0 lg:flex lg:gap-2 xl:gap-5">
              {tabs.map((tab) => {
                const active = categoryKey === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => selectCategory(tab)}
                    aria-pressed={active}
                    className="group flex w-[86px] flex-none snap-start flex-col items-center gap-2 text-center text-[13px] font-semibold leading-tight sm:w-auto sm:text-sm lg:min-w-0 lg:flex-1 xl:w-[116px] xl:flex-none"
                  >
                    <span
                      className={`grid h-14 w-14 place-items-center rounded-full transition-colors sm:h-16 sm:w-16 ${
                        active
                          ? "bg-white text-brand-blue"
                          : "bg-white/15 text-white group-hover:bg-white/25"
                      }`}
                    >
                      <CategoryIcon icon={tab.icon} variant="solid" className="h-7 w-7" />
                    </span>
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="px-4">
        <div className="mx-auto max-w-wide">
          {/* Filter bar floating over the band's edge. One row on desktop; from tablet
              down the gender buttons get their own row; on phones everything stacks,
              each control full width. */}
          <div
            className={`relative -mt-[30px] grid grid-cols-1 gap-2 rounded-3xl bg-white p-2 shadow-[0_10px_30px_rgb(16_24_40/0.10)] sm:grid-cols-[minmax(0,1fr)_230px] ${
              showGenderFilter
                ? "lg:grid-cols-[auto_minmax(0,1fr)_230px] lg:rounded-full"
                : "sm:rounded-full"
            }`}
          >
            {showGenderFilter && (
              <div
                role="group"
                aria-label="Kinek?"
                title={
                  genderDisabled
                    ? "Ebben a kategóriában nincs nemek szerinti szűrés"
                    : undefined
                }
                className={`flex gap-1 transition-opacity sm:col-span-2 lg:col-span-1 ${
                  genderDisabled ? "pointer-events-none opacity-35" : ""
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
                      className={`h-[42px] flex-1 rounded-full px-2 text-sm font-semibold transition-colors sm:px-[18px] ${
                        active
                          ? "bg-charcoal-dark text-white"
                          : "text-muted hover:text-charcoal-dark"
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            )}
            <label className="flex h-[42px] items-center gap-2 rounded-full bg-surface px-[18px] text-muted focus-within:ring-2 focus-within:ring-brand-blue">
              <span className="sr-only">Keresés terméknévre</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                className="h-4 w-4 shrink-0"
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
                className="h-full w-full bg-transparent text-[15px] text-charcoal-dark outline-none placeholder:text-muted"
              />
            </label>
            {/* Native select chrome differs per browser — the arrow is drawn by hand. */}
            <label className="relative">
              <span className="sr-only">Rendezés</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as ProductSort)}
                className="h-[42px] w-full cursor-pointer appearance-none rounded-full bg-surface pl-[18px] pr-11 text-sm font-semibold text-charcoal-dark outline-none focus:ring-2 focus:ring-brand-blue"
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
                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </label>
          </div>

          {showPopular && <PopularRow items={popularItems} />}

          <section className="mt-10 pb-14">
            <h2 className="mb-3.5 flex items-center gap-2.5 text-[22px] font-extrabold tracking-tight text-charcoal-dark 2xl:text-[26px]">
              <span aria-hidden="true" className="h-2.5 w-2.5 flex-none rounded-full bg-brand-blue" />
              {selectedTab.kind === "all" ? "Összes termék" : selectedTab.label}
            </h2>
            {filtered.length === 0 ? (
              <p className="rounded-3xl bg-white px-6 py-16 text-center text-muted">
                {query.trim()
                  ? `Nincs a(z) „${query.trim()}” keresésnek megfelelő termék.`
                  : "Nincs termék a kiválasztott szűrőknek megfelelően."}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 2xl:grid-cols-6 2xl:gap-5">
                  {pageItems.map((item) => (
                    <ProductListCard key={itemKey(item)} item={item} />
                  ))}
                </div>

                {pageCount > 1 && (
                  <div className="mt-9 flex flex-wrap justify-center gap-1.5">
                    {Array.from({ length: pageCount }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPage(i)}
                        aria-current={page === i ? "page" : undefined}
                        className={`h-[42px] min-w-[42px] rounded-full px-3 text-sm font-semibold transition-colors ${
                          page === i
                            ? "bg-brand-blue text-white"
                            : "bg-white text-charcoal-dark hover:text-brand-blue"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

// The popular products: one row, cards exactly as wide as in the grid below (2 / 3 / 5
// across), so whole cards are in view. More than fit scroll sideways with snap, paged
// by the arrow buttons, which only show when there is somewhere to go.
function PopularRow({ items }: { items: ListItem[] }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateArrows = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setCanPrev(row.scrollLeft > 4);
    setCanNext(row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener("resize", updateArrows);
    return () => window.removeEventListener("resize", updateArrows);
  }, [updateArrows, items]);

  function page(direction: 1 | -1) {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth, behavior: "smooth" });
  }

  const arrowClass =
    "grid h-10 w-10 place-items-center rounded-full bg-white text-charcoal-dark transition-colors hover:text-brand-blue disabled:opacity-35 disabled:hover:text-charcoal-dark";

  return (
    <section className="mt-10">
      <div className="mb-3.5 flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2.5 text-[22px] font-extrabold tracking-tight text-charcoal-dark 2xl:text-[26px]">
          <span aria-hidden="true" className="h-2.5 w-2.5 flex-none rounded-full bg-brand-violet" />
          Népszerű most
        </h2>
        {(canPrev || canNext) && (
          <div className="flex gap-1.5">
            {([-1, 1] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => page(dir)}
                disabled={dir === -1 ? !canPrev : !canNext}
                aria-label={dir === -1 ? "Előző népszerű termékek" : "További népszerű termékek"}
                className={arrowClass}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d={dir === -1 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>
      <div
        ref={rowRef}
        onScroll={updateArrows}
        // A sideways scroller clips everything outside its box, card shadows too. The
        // padding gives the shadows room inside it; the negative margin cancels the
        // padding so the cards still line up with the grid below.
        className="-mx-3 -mb-10 -mt-3 grid snap-x snap-mandatory scroll-px-3 grid-flow-col auto-cols-[calc((100%-0.75rem)/2)] gap-3 overflow-x-auto px-3 pb-10 pt-3 [scrollbar-width:none] sm:auto-cols-[calc((100%-2rem)/3)] sm:gap-4 lg:auto-cols-[calc((100%-4rem)/5)] 2xl:auto-cols-[calc((100%-6.25rem)/6)] 2xl:gap-5"
      >
        {items.map((item) => (
          <div key={itemKey(item)} className="grid snap-start">
            <ProductListCard item={item} popular />
          </div>
        ))}
      </div>
    </section>
  );
}

function ProductListCard({
  item,
  popular = false,
}: {
  item: ListItem;
  popular?: boolean;
}) {
  return item.type === "malfini" ? (
    <MalfiniProductCard
      product={item.product}
      minPrice={item.product.minPrice}
      popular={popular}
    />
  ) : (
    <ProductCard product={item.product} popular={popular} />
  );
}
