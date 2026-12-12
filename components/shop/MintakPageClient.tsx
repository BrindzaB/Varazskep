"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ProductPickerPanel, { type PickerMotif } from "@/components/designer/ProductPickerPanel";
import type { PickerProduct } from "@/lib/designer/pickerProducts";
import { withClipart } from "@/lib/designer/clipartLink";
import { matchesSearch, PRODUCTS_CATEGORY_PARAM } from "@/lib/shop/productList";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";

export interface MintakClipart {
  id: string;
  name: string;
  category: string;
  svgUrl: string;
  darkSvgUrl: string | null;
}

// The product a customer brought from its detail page: a motif then opens the designer on
// it straight away, without asking "Mire tegyük?".
export interface MintakProductContext {
  name: string;
  // The chosen colour.
  detail: string;
  imageUrl: string | null;
  // The designer on this product, colour and size, without a motif.
  designerHref: string;
  productHref: string;
}

interface Props {
  cliparts: MintakClipart[];
  // The designer's product list, for "Mire tegyük?" (empty when a product is in context).
  pickerProducts: PickerProduct[];
  context: MintakProductContext | null;
  initialCategory: string | null;
  initialQuery: string;
  initialDarkOnly: boolean;
}

const ALL = "__all__";
// Motifs drawn per step: the SVGs are not small, so the grid grows on request.
const PAGE_SIZE = 40;

// Writes the filters into the address in place (no history entry), so Back from the
// designer lands on the same list, and a filtered list can be shared.
function syncUrl(category: string, query: string, darkOnly: boolean) {
  const url = new URL(window.location.href);
  if (category !== ALL) url.searchParams.set(PRODUCTS_CATEGORY_PARAM, category);
  else url.searchParams.delete(PRODUCTS_CATEGORY_PARAM);
  if (query.trim()) url.searchParams.set("q", query.trim());
  else url.searchParams.delete("q");
  if (darkOnly) url.searchParams.set("sotet", "1");
  else url.searchParams.delete("sotet");
  window.history.replaceState(window.history.state, "", url);
}

export default function MintakPageClient({
  cliparts,
  pickerProducts,
  context,
  initialCategory,
  initialQuery,
  initialDarkOnly,
}: Props) {
  // Categories with their motif counts, in the server's (Hungarian alphabetical) order.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of cliparts) counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
    return Array.from(counts, ([name, count]) => ({ name, count }));
  }, [cliparts]);

  const [category, setCategory] = useState<string>(
    initialCategory && categories.some((c) => c.name === initialCategory) ? initialCategory : ALL,
  );
  const [query, setQuery] = useState(initialQuery);
  const [darkOnly, setDarkOnly] = useState(initialDarkOnly);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [picked, setPicked] = useState<PickerMotif | null>(null);

  useEffect(() => {
    syncUrl(category, query, darkOnly);
    setShown(PAGE_SIZE);
  }, [category, query, darkOnly]);

  const filtered = useMemo(
    () =>
      cliparts.filter(
        (c) =>
          (category === ALL || c.category === category) &&
          (!darkOnly || c.darkSvgUrl) &&
          matchesSearch([c.name, c.category], query),
      ),
    [cliparts, category, darkOnly, query],
  );
  const visible = filtered.slice(0, shown);

  // "Termék nélkül" keeps the filters, drops only the product.
  const withoutProductHref = useMemo(() => {
    const params = new URLSearchParams();
    if (category !== ALL) params.set(PRODUCTS_CATEGORY_PARAM, category);
    if (query.trim()) params.set("q", query.trim());
    if (darkOnly) params.set("sotet", "1");
    const qs = params.toString();
    return qs ? `/mintak?${qs}` : "/mintak";
  }, [category, query, darkOnly]);

  return (
    <>
      {/* Blue hero band, as on Termékek: title, then the occasion buttons. */}
      <div className="relative overflow-hidden bg-brand-blue px-4 pb-16 pt-8 text-white">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[420px] bg-white/[0.12] [clip-path:polygon(100%_28%,100%_100%,10%_100%)] xl:block 2xl:w-[560px]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-[240px] bg-brand-violet [clip-path:polygon(100%_48%,100%_100%,30%_100%)] xl:block 2xl:w-[320px]"
        />
        <div className="relative mx-auto max-w-wide">
          <h1 className="text-[2rem] font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Minták
          </h1>
          <p className="mt-1.5 text-white/85">
            {context
              ? "Válassz mintát – a tervezőben már a termékeden lesz."
              : `${cliparts.length} motívum – válassz egyet, és tedd pólóra, bögrére, párnára vagy táskára.`}
          </p>

          {context && <ContextCard context={context} withoutProductHref={withoutProductHref} />}

          <div
            role="group"
            aria-label="Alkalom"
            // Phones: one sideways-scrolling row; from tablets up the buttons wrap.
            className="-mr-4 mt-6 flex gap-2 overflow-x-auto pb-1 pr-4 [scrollbar-width:none] sm:mr-0 sm:flex-wrap sm:overflow-visible sm:pr-0 xl:max-w-[calc(100%-260px)]"
          >
            <CategoryButton label="Összes" count={cliparts.length} active={category === ALL} onClick={() => setCategory(ALL)} />
            {categories.map((c) => (
              <CategoryButton
                key={c.name}
                label={c.name}
                count={c.count}
                active={category === c.name}
                onClick={() => setCategory(c.name)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="px-4">
        <div className="mx-auto max-w-wide">
          {/* Filter bar floating over the band's edge, as on Termékek. */}
          <div className="relative -mt-[30px] grid grid-cols-1 gap-2 rounded-3xl bg-white p-2 shadow-[0_10px_30px_rgb(16_24_40/0.10)] sm:grid-cols-[minmax(0,1fr)_auto] sm:rounded-full">
            <label className="flex h-[42px] items-center gap-2 rounded-full bg-surface px-[18px] text-muted focus-within:ring-2 focus-within:ring-brand-blue">
              <span className="sr-only">Keresés a minták között</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Keresés: pl. szülinap, macska, gamer…"
                className="h-full w-full bg-transparent text-[15px] text-charcoal-dark outline-none placeholder:text-muted"
              />
            </label>
            <button
              type="button"
              onClick={() => setDarkOnly((v) => !v)}
              aria-pressed={darkOnly}
              title="Csak a sötét alapú termékeken is jól látszó minták"
              className={`flex h-[42px] items-center justify-center gap-2 rounded-full px-[18px] text-sm font-semibold transition-colors ${
                darkOnly ? "bg-charcoal-dark text-white" : "bg-surface text-charcoal-dark hover:text-brand-blue"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full border border-border-medium bg-[linear-gradient(90deg,#fff_50%,#1d2124_50%)]"
              />
              Sötét termékre is
            </button>
          </div>

          <section className="mt-10 pb-14">
            <h2 className="mb-3.5 flex items-center gap-2.5 text-[22px] font-extrabold tracking-tight text-charcoal-dark 2xl:text-[26px]">
              <span aria-hidden="true" className="h-2.5 w-2.5 flex-none rounded-full bg-brand-blue" />
              {category === ALL ? "Összes minta" : category}
              <span className="text-base font-semibold text-muted">{filtered.length}</span>
            </h2>

            {filtered.length === 0 ? (
              <p className="rounded-3xl bg-white px-6 py-16 text-center text-muted">
                {query.trim()
                  ? `Nincs a(z) „${query.trim()}” keresésnek megfelelő minta.`
                  : "Nincs minta a kiválasztott szűrőknek megfelelően."}
              </p>
            ) : (
              <>
                {/* At most four across: the motifs are detailed and need the room. */}
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5 2xl:gap-6">
                  {visible.map((c) => (
                    <li key={c.id}>
                      <MotifCard
                        clipart={c}
                        dark={darkOnly}
                        href={context ? withClipart(context.designerHref, c.id) : null}
                        onPick={() => setPicked({ id: c.id, svgUrl: c.svgUrl })}
                      />
                    </li>
                  ))}
                </ul>
                {filtered.length > shown && (
                  <div className="mt-9 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShown((n) => n + PAGE_SIZE)}
                      className={`h-12 rounded-full bg-white px-7 text-[15px] font-bold text-charcoal-dark transition-colors hover:text-brand-blue ${CARD_SHADOW}`}
                    >
                      További minták ({filtered.length - shown})
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {picked && (
        <ProductPickerPanel products={pickerProducts} motif={picked} onClose={() => setPicked(null)} />
      )}
    </>
  );
}

function CategoryButton({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-10 flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
        active ? "bg-white text-brand-blue" : "bg-white/15 text-white hover:bg-white/25"
      }`}
    >
      {label}
      <span className={`text-xs font-medium ${active ? "text-brand-blue/70" : "text-white/75"}`}>{count}</span>
    </button>
  );
}

// A motif on a white card: the motifs have no background of their own, so the card is
// their ground. With "Sötét termékre is" on, the dark variant shows on a dark ground; the
// light/dark mark previews it card by card.
function MotifCard({
  clipart,
  dark,
  href,
  onPick,
}: {
  clipart: MintakClipart;
  dark: boolean;
  href: string | null;
  onPick: () => void;
}) {
  // Pointing at the light/dark mark previews the dark variant on this card alone, as the
  // "Sötét termékre is" switch does for the whole list.
  const [peekDark, setPeekDark] = useState(false);
  const showDark = (dark || peekDark) && clipart.darkSvgUrl;
  const className = `group relative block aspect-square w-full overflow-hidden rounded-3xl transition-[box-shadow,background-color] duration-200 hover:shadow-[0_8px_28px_rgb(16_24_40/0.09)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue ${CARD_SHADOW} ${
    showDark ? "bg-charcoal-dark" : "bg-white"
  }`;
  // Motif names are not shown anywhere in the shop (many carry broken characters), so
  // the card is labelled by its category alone.
  const label = `Minta – ${clipart.category}`;
  const body = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={showDark ? clipart.darkSvgUrl! : clipart.svgUrl}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-[9%] h-[82%] w-[82%] object-contain transition-transform duration-300 group-hover:scale-[1.05]"
      />
      {clipart.darkSvgUrl && !dark && (
        // A 32px pointer target around the 16px mark, in the card's corner.
        <span
          title="Sötét változat"
          aria-hidden="true"
          onMouseEnter={() => setPeekDark(true)}
          onMouseLeave={() => setPeekDark(false)}
          className="absolute bottom-1 right-1 grid h-8 w-8 place-items-center"
        >
          <span
            className={`h-4 w-4 rounded-full border bg-[linear-gradient(90deg,#fff_50%,#1d2124_50%)] transition-transform duration-200 ${
              peekDark ? "scale-125 border-white/60" : "border-border-medium"
            }`}
          />
        </span>
      )}
    </>
  );

  return href ? (
    <Link href={href} aria-label={label} className={className}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onPick} aria-label={label} className={className}>
      {body}
    </button>
  );
}

// The product brought from its detail page, over the motif list: what the motifs will go
// on, the way back to it, and the way out to the plain list.
function ContextCard({
  context,
  withoutProductHref,
}: {
  context: MintakProductContext;
  withoutProductHref: string;
}) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-white p-3 pr-4 text-charcoal-dark sm:max-w-[640px]">
      <span className="grid h-16 w-16 flex-none place-items-center overflow-hidden rounded-2xl bg-surface">
        {context.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={context.imageUrl} alt="" className="h-full w-full object-contain p-1" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-muted">Mintát választasz ehhez:</span>
        <b className="block truncate text-[17px] font-bold">
          {context.name}
          {context.detail && <span className="font-semibold text-muted"> · {context.detail}</span>}
        </b>
      </span>
      <span className="flex flex-none gap-2">
        <Link
          href={context.productHref}
          className="flex h-10 items-center rounded-full bg-surface px-4 text-sm font-semibold transition-colors hover:text-brand-blue"
        >
          Vissza a termékhez
        </Link>
        <Link
          href={withoutProductHref}
          className="flex h-10 items-center rounded-full bg-surface px-4 text-sm font-semibold transition-colors hover:text-brand-blue"
        >
          Termék nélkül
        </Link>
      </span>
    </div>
  );
}
