import Link from "next/link";
import type { ReactNode } from "react";
import { formatHuf } from "@/lib/utils/format";
import WithdrawalNotice from "@/components/shop/WithdrawalNotice";
import { CARD_SHADOW, PRODUCT_CARD_BADGE_CLASS } from "@/components/shop/productCardStyles";

// The product detail page in the Stúdió language, shared by Malfini garments and local
// products: on the grey ground, the photo (with its thumbnails) beside a white panel
// that carries the chips, name, price, options and the short facts; the info cards and
// the similar products follow.

export interface DetailCrumb {
  label: string;
  href?: string;
}

export interface DetailDoc {
  label: string;
  href: string;
}


interface ProductDetailLayoutProps {
  crumbs: DetailCrumb[];
  chips: string[];
  title: string;
  // Price of the current selection; null shows a dash.
  price: number | null;
  // Small note after the price, e.g. "M méret".
  priceNote?: string;
  photo: ReactNode;
  // The options column: colours, sizes, stock and the actions.
  children: ReactNode;
  features: string[];
  docs: DetailDoc[];
  // The dark "Így készül" card beside Jellemzők and Dokumentumok: a title and the steps.
  process?: { title: string; steps: string[] };
  // Small grey boxes at the bottom of the options panel, e.g. "1 db-tól" / "nincs minimum".
  facts?: DetailFact[];
}

export interface DetailFact {
  title: string;
  text: string;
}

// The facts every product page shows, Malfini and local alike.
// TODO(production time): add { title: "N munkanap", text: "gyártási idő" } once the
// shop's production time is known.
export const DETAIL_FACTS: DetailFact[] = [
  { title: "1 db-tól", text: "nincs minimum" },
  { title: "Szállítás", text: "házhoz, csomagautomatába" },
];

// Number dots of the process steps, as on the home page's "Hogyan működik?" tile.
const STEP_DOT = ["bg-brand-blue text-white", "bg-brand-violet text-white", "bg-white text-charcoal-dark"];

export default function ProductDetailLayout({
  crumbs,
  chips,
  title,
  price,
  priceNote,
  photo,
  children,
  features,
  docs,
  process,
  facts,
}: ProductDetailLayoutProps) {
  return (
    <div className="px-4">
      <nav aria-label="Morzsamenü" className="mx-auto max-w-wide pt-6">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          {crumbs.map((crumb, i) => {
            const last = i === crumbs.length - 1;
            return (
              <li key={i} className="flex items-center gap-1.5">
                {crumb.href && !last ? (
                  <Link href={crumb.href} className="text-muted transition-colors hover:text-charcoal-dark">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={last ? "font-bold text-charcoal-dark" : undefined}>
                    {crumb.label}
                  </span>
                )}
                {!last && <span aria-hidden="true">›</span>}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Photo (with its thumbnails) on the left, the white options panel on the right;
          stacked on phones. Desktop: the photo is a square sized from the window height
          (--ph), so it and the panel fit on one screen; both stretch to the taller of the
          two, so their lower edges line up. The same 20px gap runs between all the cards. */}
      <section className="mx-auto mt-5 grid max-w-wide grid-cols-1 gap-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:[--ph:clamp(420px,calc(100dvh-240px),620px)]">
        <div className="lg:flex">{photo}</div>

        <div className={`flex flex-col gap-[18px] rounded-3xl bg-white p-6 sm:p-7 2xl:rounded-[32px] ${CARD_SHADOW}`}>
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {chips.map((chip, i) => (
                <span
                  key={chip}
                  className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${CHIP_TONES[i % CHIP_TONES.length]}`}
                >
                  {chip}
                </span>
              ))}
            </div>
          )}
          <div>
            <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] text-charcoal-dark sm:text-[2.5rem]">
              {title}
            </h1>
            <p className="mt-1.5 text-[22px] font-extrabold text-charcoal-dark sm:text-2xl">
              {price !== null && price > 0 ? formatHuf(price) : "-"}
              {priceNote && (
                <span className="ml-2 text-sm font-semibold text-muted">{priceNote}</span>
              )}
            </p>
          </div>
          <div>{children}</div>
          {facts && facts.length > 0 && (
            <div className="mt-auto grid auto-cols-fr grid-flow-col gap-2.5">
              {facts.map((fact) => (
                <div key={fact.title} className="rounded-2xl bg-surface px-3.5 py-2.5">
                  <b className="block text-sm text-charcoal-dark">{fact.title}</b>
                  <span className="text-xs text-muted">{fact.text}</span>
                </div>
              ))}
            </div>
          )}
          <WithdrawalNotice className={facts && facts.length > 0 ? "" : "mt-auto"} />
        </div>

        {/* The info cards line up with the columns above: Jellemzők under the photo (it
            takes the photo column's width and never widens it), Dokumentumok and the
            process card under the panel, 1/3 to 2/3. */}
        {features.length > 0 && (
          <section className={`rounded-3xl bg-white p-6 sm:p-7 lg:w-0 lg:min-w-full 2xl:rounded-[32px] ${CARD_SHADOW}`}>
            <h2 className="mb-3.5 text-xl font-extrabold tracking-tight text-charcoal-dark">
              Jellemzők
            </h2>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm text-charcoal-light sm:grid-cols-2">
              {features.map((feature, i) => (
                <li key={i} className="flex items-baseline gap-2.5">
                  <span className="h-1.5 w-1.5 flex-none -translate-y-0.5 rounded-full bg-brand-blue" />
                  {feature}
                </li>
              ))}
            </ul>
          </section>
        )}
        {(docs.length > 0 || process) && (
          <div
            className={`grid grid-cols-1 gap-5 lg:col-start-2 ${
              docs.length > 0 && process ? "md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : ""
            }`}
          >
          {docs.length > 0 && (
            // Brand blue, with a corner triangle as on the home tiles.
            <section className={`relative overflow-hidden rounded-3xl bg-brand-blue p-6 text-white sm:p-7 2xl:rounded-[32px] ${CARD_SHADOW}`}>
              <span
                aria-hidden="true"
                className="absolute -right-10 -top-10 h-[150px] w-[150px] bg-white/[0.14] [clip-path:polygon(0_0,100%_0,100%_100%)]"
              />
              <h2 className="relative mb-3.5 text-xl font-extrabold tracking-tight text-white">
                Dokumentumok
              </h2>
              <div className="relative flex flex-wrap gap-2">
                {docs.map((doc) => (
                  <a
                    key={doc.href}
                    href={doc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-[38px] items-center gap-2 rounded-full bg-white px-3.5 text-sm font-semibold text-charcoal-dark transition-colors hover:bg-white/90"
                  >
                    <DocIcon />
                    {doc.label}
                  </a>
                ))}
              </div>
            </section>
          )}
          {process && (
            <section className={`rounded-3xl bg-charcoal-dark p-6 text-white sm:p-7 2xl:rounded-[32px] ${CARD_SHADOW}`}>
              <h2 className="mb-3.5 text-xl font-extrabold tracking-tight text-white">
                {process.title}
              </h2>
              <ol className="flex flex-col gap-2">
                {process.steps.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-[18px] bg-white/[0.07] px-3 py-2.5 lg:gap-3.5 lg:px-4"
                  >
                    <span
                      className={`grid h-[30px] w-[30px] flex-none place-items-center rounded-full text-[13px] font-bold ${STEP_DOT[i % STEP_DOT.length]}`}
                    >
                      {i + 1}
                    </span>
                    <span className="text-[15px] font-bold">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          </div>
        )}
      </section>
    </div>
  );
}

// Chips over the name: brand-blue, magenta and grey tints, in turn.
const CHIP_TONES = [
  "bg-[#e3f4fc] text-[#0b6e9d]",
  "bg-[#fde6f1] text-[#b0105f]",
  "bg-[#f1f3f5] text-charcoal-light",
];

// ── Photo ────────────────────────────────────────────────────────────────────────

export interface PhotoView {
  key: string;
  label: string;
  // With a thumbnail for every view, the views also show as a strip of small photos
  // beside the big one (under it on phones).
  thumbUrl?: string;
  // Only in the thumbnail strip, not in the Elöl / Hátul switch on the photo.
  thumbOnly?: boolean;
}

interface ProductDetailPhotoProps {
  imageUrl: string | null;
  alt: string;
  // Garment photos on white are inset; local photos carry their own ground and fill.
  fit: "contain" | "cover";
  popular?: boolean;
  views?: PhotoView[];
  activeView?: string;
  onViewChange?: (key: string) => void;
}

export function ProductDetailPhoto({
  imageUrl,
  alt,
  fit,
  popular = false,
  views,
  activeView,
  onViewChange,
}: ProductDetailPhotoProps) {
  const multiView = Boolean(views && views.length > 1 && onViewChange);
  const thumbs = multiView && views!.every((v) => v.thumbUrl);
  const switchViews = (views ?? []).filter((v) => !v.thumbOnly);
  const showViews = Boolean(onViewChange) && switchViews.length > 1;
  const main = (
    // Square; on desktop --ph wide (set by the layout) and as tall as its row.
    <div className={`relative aspect-square w-full overflow-hidden rounded-3xl bg-white lg:aspect-auto lg:min-h-[var(--ph)] lg:w-[var(--ph)] lg:flex-none 2xl:rounded-[32px] ${CARD_SHADOW}`}>
      {popular && <span className={PRODUCT_CARD_BADGE_CLASS}>Népszerű</span>}
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={alt}
          className={
            fit === "cover"
              ? "h-full w-full object-cover"
              : // The view switch sits on the photo's lower edge: keep the garment clear of it.
                `absolute inset-0 h-full w-full object-contain p-8 ${showViews ? "pb-20" : ""}`
          }
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="64"
            height="64"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-border-medium"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </div>
      )}
      {showViews && views && onViewChange && (
        <div className="absolute bottom-6 left-1/2 flex w-[180px] -translate-x-1/2 rounded-full bg-white p-[5px] shadow-[0_6px_18px_rgb(16_24_40/0.1)]">
          {switchViews.map((view) => {
            const on = view.key === activeView;
            return (
              <button
                key={view.key}
                type="button"
                onClick={() => onViewChange(view.key)}
                aria-pressed={on}
                className={`h-[38px] flex-1 rounded-full text-sm transition-colors ${
                  on
                    ? "bg-charcoal-dark font-bold text-white"
                    : "font-semibold text-charcoal-dark hover:bg-surface"
                }`}
              >
                {view.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
  if (!thumbs || !views || !onViewChange) return main;
  return (
    // Phones: the strip under the photo; desktop: a column on its left.
    <div className="flex flex-col gap-3 lg:flex-row-reverse lg:gap-3">
      {main}
      <div className="flex gap-2.5 lg:w-[84px] lg:flex-none lg:flex-col lg:gap-3">
        {views.map((v) => {
          const on = v.key === activeView;
          return (
            <button
              key={v.key}
              type="button"
              onClick={() => onViewChange(v.key)}
              aria-pressed={on}
              aria-label={v.label}
              title={v.label}
              className={`aspect-square w-[72px] overflow-hidden rounded-2xl bg-white p-2 transition-shadow lg:w-full ${
                on
                  ? "ring-2 ring-charcoal-dark"
                  : `${CARD_SHADOW} hover:ring-2 hover:ring-border-medium`
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumbUrl} alt="" className="h-full w-full object-contain" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Options column ───────────────────────────────────────────────────────────────

// Row above a group of options: the group's name, and on the right the current value.
export function OptionLabel({ label, aside }: { label: string; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-3 text-sm">
      <span className="font-semibold text-charcoal-dark">{label}</span>
      {aside}
    </div>
  );
}

export const OPTION_ASIDE_CLASS = "text-muted";

// A colour swatch: 30px circle; the selected one gets a blue ring off its edge.
export function swatchClass(selected: boolean): string {
  return `h-[30px] w-[30px] overflow-hidden rounded-full ring-1 ring-inset ring-black/10 outline-offset-2 transition-[outline-color] ${
    selected ? "outline outline-2 outline-brand-blue" : "hover:outline hover:outline-2 hover:outline-border-medium"
  }`;
}

export function sizeClass(selected: boolean): string {
  return `h-10 min-w-[50px] rounded-full border px-3.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:border-border-light disabled:bg-white disabled:text-[#b3b8bd] disabled:line-through ${
    selected
      ? "border-brand-blue bg-brand-blue text-white"
      : "border-surface bg-surface text-charcoal-dark hover:border-brand-blue"
  }`;
}

export function StockLine({ inStock, sizeLabel }: { inStock: boolean; sizeLabel: string }) {
  return (
    <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-muted">
      <span
        className={`h-2 w-2 rounded-full ${inStock ? "bg-[#1fae6b]" : "bg-border-medium"}`}
        aria-hidden="true"
      />
      {inStock
        ? `Raktáron${sizeLabel ? `, ${sizeLabel} méretben` : ""}`
        : "Ez a méret jelenleg nem elérhető."}
    </p>
  );
}

// flex-1 only side by side: in the stacked phone column it would set the height basis to
// 0 and squash the 52px buttons to their text height.
const ACTION_CLASS =
  "inline-flex h-[50px] flex-none items-center sm:flex-1 justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95";

// Kosárba (blue) and the designer (magenta, the shop's second brand colour), side by
// side; stacked on phones.
export function DetailActions({
  onAddToCart,
  addDisabled,
  designerHref,
  motifsHref,
  designRequired = false,
  designDisabled = false,
}: {
  onAddToCart: () => void;
  addDisabled: boolean;
  designerHref: string | null;
  // The Minták page with this product, colour and size in context: a motif picked there
  // opens the designer on this product. Only for designable products.
  motifsHref?: string | null;
  // Photo products (canvas print, puzzle) are only sold with the customer's picture: one
  // "Kép feltöltése" button into the designer instead of Kosárba + Tervező megnyitása.
  designRequired?: boolean;
  // The chosen size cannot be ordered (out of stock): the button is shown but inactive.
  designDisabled?: boolean;
}) {
  if (designRequired && designerHref) {
    return (
      <div className="mt-5">
        {designDisabled ? (
          <span
            aria-disabled="true"
            className={`${ACTION_CLASS} w-full cursor-not-allowed bg-brand-blue opacity-45`}
          >
            <UploadIcon />
            Kép feltöltése
          </span>
        ) : (
          <Link href={designerHref} className={`${ACTION_CLASS} w-full bg-brand-blue`}>
            <UploadIcon />
            Kép feltöltése
          </Link>
        )}
        <p className="mt-2 text-[13px] text-muted">
          A Tervezőben feltöltöd a fotódat, elrendezed, és onnan teszed a kosárba.
        </p>
      </div>
    );
  }
  return (
    <>
    <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
      <button
        type="button"
        onClick={onAddToCart}
        disabled={addDisabled}
        className={`${ACTION_CLASS} bg-brand-blue disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100`}
      >
        <CartIcon />
        Kosárba
      </button>
      {designerHref && (
        <Link href={designerHref} className={`${ACTION_CLASS} bg-brand-violet`}>
          <PenIcon />
          Tervező megnyitása
        </Link>
      )}
    </div>
    {designerHref && motifsHref && (
      // A full-width row under both buttons, white with an edge line so it reads as a
      // link rather than one of the grey fact boxes further down.
      <Link
        href={motifsHref}
        className="group mt-2.5 flex items-center gap-3 rounded-2xl border border-border-light bg-white px-3.5 py-2.5 transition-colors hover:border-brand-violet/40"
      >
        <span
          aria-hidden="true"
          className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-brand-violet/10 text-brand-violet"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <rect x="4" y="4" width="7" height="7" rx="1.5" />
            <rect x="13" y="4" width="7" height="7" rx="1.5" />
            <rect x="4" y="13" width="7" height="7" rx="1.5" />
            <rect x="13" y="13" width="7" height="7" rx="1.5" />
          </svg>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <b className="block text-sm text-charcoal-dark">Nincs még ötleted?</b>
          <span className="text-[13px] text-muted">Válassz hozzá kész mintát a Minták közül</span>
        </span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-5 w-5 flex-none text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand-violet"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14m-5-5 5 5-5 5" />
        </svg>
      </Link>
    )}
    </>
  );
}

// ── Similar products ─────────────────────────────────────────────────────────────

// "Ehhez hasonlók": up to six product cards under the details (SIMILAR_LIMIT); 2 / 3 / 6
// across, so the rows come out full. The page picks them.
export function SimilarProducts({ children }: { children: ReactNode }) {
  return (
    <div className="px-4">
      <section className="mx-auto mt-12 max-w-wide 2xl:mt-14">
        <h2 className="mb-4 text-[22px] font-black tracking-[-0.02em] text-charcoal-dark sm:text-[26px] 2xl:text-[30px]">
          Ehhez hasonlók
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6 2xl:gap-5">{children}</div>
      </section>
    </div>
  );
}

// ── Icons ────────────────────────────────────────────────────────────────────────

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
      <path
        d="M3 4h2l2.2 11h11l2-8H6.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="19.5" r="1.6" fill="currentColor" />
      <circle cx="17" cy="19.5" r="1.6" fill="currentColor" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
      <path
        d="M12 15V4m0 0-4.5 4.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PenIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
      <path
        d="M15.6 3.6a2.2 2.2 0 0 1 3.1 0l1.7 1.7a2.2 2.2 0 0 1 0 3.1L9.6 19.2 4 20.5l1.3-5.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 flex-none text-muted" aria-hidden="true">
      <path
        d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7.5 1.5V8.5h5ZM8 12.5v1.5h8v-1.5Zm0 3.5v1.5h6V16Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}
