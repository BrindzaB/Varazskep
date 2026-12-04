import Link from "next/link";
import type { ReactNode } from "react";
import { formatHuf } from "@/lib/utils/format";
import { PRODUCT_CARD_BADGE_CLASS } from "@/components/shop/productCardStyles";

// The product detail page in the Stúdió language, shared by Malfini garments and local
// products: the products page's blue band carries the breadcrumb, chips, name and price;
// the photo card sits beside them and reaches down onto the grey ground, where the
// options, the info cards and the similar products follow.

export interface DetailCrumb {
  label: string;
  href?: string;
}

export interface DetailDoc {
  label: string;
  href: string;
}

// The Stúdió card lift (hairline edge, contact and ambient shadow) — also the designer's.
export const CARD_SHADOW =
  "shadow-[0_0_0_1px_rgb(16_24_40/0.04),0_2px_4px_rgb(16_24_40/0.05),0_8px_24px_rgb(16_24_40/0.08)]";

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
}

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
}: ProductDetailLayoutProps) {
  return (
    <>
      <div className="bg-brand-blue px-4 pb-4 pt-6">
        <nav aria-label="Morzsamenü" className="mx-auto max-w-layout">
          <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-white/80">
            {crumbs.map((crumb, i) => {
              const last = i === crumbs.length - 1;
              return (
                <li key={i} className="flex items-center gap-1.5">
                  {crumb.href && !last ? (
                    <Link href={crumb.href} className="text-white/80 transition-colors hover:text-white">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={last ? "font-semibold text-white" : undefined}>
                      {crumb.label}
                    </span>
                  )}
                  {!last && <span aria-hidden="true">›</span>}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>

      <div className="px-4">
        {/* Phones: title (in the band), photo (over the band's edge), options. Desktop:
            the photo takes the left column of both rows, the band ends under the title. */}
        <div className="mx-auto grid max-w-layout grid-cols-1 lg:grid-cols-2 lg:gap-x-10">
          {/* The band's lower part is this cell's own background, stretched to the
              screen edges, so it always ends exactly under the price. */}
          <div className="relative isolate pb-14 before:absolute before:inset-y-0 before:-left-[100vw] before:-right-[100vw] before:-z-10 before:bg-brand-blue lg:col-start-2 lg:row-start-1 lg:pb-10">
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-semibold text-white"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}
            <h1 className="mt-2.5 text-[2rem] font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              {title}
            </h1>
            <p className="mt-2 whitespace-nowrap text-2xl font-extrabold text-white sm:text-[28px]">
              {price !== null && price > 0 ? formatHuf(price) : "—"}
              {priceNote && (
                <span className="ml-2 text-sm font-medium text-white/85">{priceNote}</span>
              )}
            </p>
          </div>

          {/* Square at every width: it keeps its own height instead of stretching to
              the options column. */}
          <div className="relative z-10 -mt-10 self-start lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0">
            {photo}
          </div>

          <div className="pt-7 lg:col-start-2 lg:row-start-2">{children}</div>
        </div>

        {(features.length > 0 || docs.length > 0) && (
          // Always two columns on desktop: a lone card (no documents) keeps the left
          // half, under the photo, instead of stretching across the page.
          <div className="mx-auto mt-8 grid max-w-layout grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-10">
            {features.length > 0 && (
              <section className={`rounded-3xl bg-white p-6 ${CARD_SHADOW}`}>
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
            {docs.length > 0 && (
              <section className={`rounded-3xl bg-white p-6 ${CARD_SHADOW}`}>
                <h2 className="mb-3.5 text-xl font-extrabold tracking-tight text-charcoal-dark">
                  Dokumentumok
                </h2>
                <div className="flex flex-wrap gap-2">
                  {docs.map((doc) => (
                    <a
                      key={doc.href}
                      href={doc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-[38px] items-center gap-2 rounded-full bg-surface px-3.5 text-sm font-semibold text-charcoal-dark transition-colors hover:bg-border-light"
                    >
                      <DocIcon />
                      {doc.label}
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ── Photo ────────────────────────────────────────────────────────────────────────

export interface PhotoView {
  key: string;
  label: string;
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
  const showViews = Boolean(views && views.length > 1 && onViewChange);
  return (
    <div className={`relative aspect-square w-full overflow-hidden rounded-3xl bg-white ${CARD_SHADOW}`}>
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
                `h-full w-full object-contain p-6 ${showViews ? "pb-16" : ""}`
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
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-surface p-1">
          {views.map((view) => {
            const on = view.key === activeView;
            return (
              <button
                key={view.key}
                type="button"
                onClick={() => onViewChange(view.key)}
                aria-pressed={on}
                className={`h-[34px] rounded-full px-4 text-[13px] font-semibold transition-colors ${
                  on
                    ? "bg-white text-charcoal-dark shadow-[0_1px_2px_rgb(16_24_40/0.12)]"
                    : "text-muted hover:text-charcoal-dark"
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
}

// ── Options column ───────────────────────────────────────────────────────────────

// Row above a group of options: the group's name, and on the right the current value
// or a link (Mérettáblázat).
export function OptionLabel({ label, aside }: { label: string; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-3 text-sm">
      <span className="font-semibold text-charcoal-dark">{label}</span>
      {aside}
    </div>
  );
}

export const OPTION_ASIDE_CLASS = "text-muted";
export const OPTION_LINK_CLASS = "text-[13px] font-semibold text-brand-blue hover:underline";

// A colour swatch: 30px circle; the selected one gets a blue ring off its edge.
export function swatchClass(selected: boolean): string {
  return `h-[30px] w-[30px] overflow-hidden rounded-full ring-1 ring-inset ring-black/10 outline-offset-2 transition-[outline-color] ${
    selected ? "outline outline-2 outline-brand-blue" : "hover:outline hover:outline-2 hover:outline-border-medium"
  }`;
}

export function sizeClass(selected: boolean): string {
  return `h-[42px] min-w-[54px] rounded-full border px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:border-border-light disabled:bg-white disabled:text-[#b3b8bd] disabled:line-through ${
    selected
      ? "border-brand-blue bg-brand-blue text-white"
      : "border-border-light bg-white text-charcoal-dark hover:border-brand-blue"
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
  "inline-flex h-[52px] flex-none items-center sm:flex-1 justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95";

// Kosárba (blue) and the designer (magenta, the shop's second brand colour), side by
// side; stacked on phones.
export function DetailActions({
  onAddToCart,
  addDisabled,
  designerHref,
}: {
  onAddToCart: () => void;
  addDisabled: boolean;
  designerHref: string | null;
}) {
  return (
    <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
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
  );
}

// ── Similar products ─────────────────────────────────────────────────────────────

// "Ehhez hasonlók": up to four product cards under the details. The page picks them.
export function SimilarProducts({ children }: { children: ReactNode }) {
  return (
    <div className="px-4">
      <section className="mx-auto mt-12 max-w-layout">
        <h2 className="mb-3.5 text-[22px] font-extrabold tracking-tight text-charcoal-dark">
          Ehhez hasonlók
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{children}</div>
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
