"use client";

import Link from "next/link";
import { type DragEvent, type ReactNode, useEffect, useRef, useState } from "react";
import ClipartPicker from "./ClipartPicker";
import BaseColorGuideModal from "./BaseColorGuideModal";
import DesignerTour, { useTourAutoStart } from "./DesignerTour";
import { useGuideStore } from "@/lib/designer/guideStore";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import { formatHuf } from "@/lib/utils/format";

// The designer's "Műhely" frame in the Stúdió language: a white tool rail, the canvas on
// a large card and the product card beside it — the two cards always end on one line.
// The motif library and the image upload open in a panel next to the rail (under the
// canvas on phones); text is added straight away. On phones the rail is a capsule that
// stays at the top under the site header.

type Tool = "clip" | "img";

export interface WorkbenchUpload {
  isUploading: boolean;
  error: string | null;
  // Opens the file dialog.
  pick: () => void;
  // Uploads a dropped file; resolves true once it is on the canvas.
  uploadFile: (file: File) => Promise<boolean>;
}

interface DesignerWorkbenchProps {
  // The rail's Termék button: the product chooser (carrying the opening motif, if any).
  productPickerHref: string;
  onClipartSelect: (svgUrl: string, darkSvgUrl: string | null) => void;
  onAddText: () => void;
  upload: WorkbenchUpload;
  // Called when a tool is chosen (Minta, Kép, Szöveg) — the designer leaves preview mode.
  onToolUse?: () => void;
  // Above the canvas: the side switch and the light/dark motif switch.
  stageTop: ReactNode;
  canvas: ReactNode;
  // Options of the selected text, or null when no text is selected.
  textToolbar: ReactNode | null;
  // Under the canvas, e.g. the product photo of a local product.
  stageBelow?: ReactNode;
  // Content of the product card.
  side: ReactNode;
}

const TOOL_TITLES: Record<Tool, string> = { clip: "Minták", img: "Saját kép" };

export default function DesignerWorkbench({
  productPickerHref,
  onClipartSelect,
  onAddText,
  upload,
  onToolUse,
  stageTop,
  canvas,
  textToolbar,
  stageBelow,
  side,
}: DesignerWorkbenchProps) {
  const [tool, setTool] = useState<Tool | null>(null);
  const asideRef = useRef<HTMLElement>(null);
  const tourOpen = useGuideStore((s) => s.tourOpen);
  const baseGuideOpen = useGuideStore((s) => s.baseGuideOpen);
  useTourAutoStart();
  // Leaving the designer closes any guide, so none is open on the next visit.
  useEffect(() => () => useGuideStore.getState().reset(), []);

  const toggle = (next: Tool) => {
    onToolUse?.();
    setTool((current) => (current === next ? null : next));
  };

  return (
    // From lg up the workbench fills the window under the site header (73px): the rail and
    // the product panel are flush white columns at the edges, the canvas stage takes the rest.
    <div className="px-4 py-5 lg:h-[calc(100dvh-73px)] lg:p-0">
      <div className="mx-auto grid max-w-layout grid-cols-1 gap-4 lg:h-full lg:max-w-none lg:grid-cols-[96px_minmax(0,1fr)_340px] lg:gap-0 xl:grid-cols-[104px_minmax(0,1fr)_380px]">
        <nav
          aria-label="Tervezőeszközök"
          // Phones: a capsule kept in view just under the sticky site header (73px).
          className={`sticky top-[81px] z-20 grid grid-cols-5 gap-1 self-start rounded-full bg-white p-1.5 lg:static lg:h-full lg:grid-cols-1 lg:grid-rows-[repeat(4,auto)_1fr] lg:content-start lg:gap-2 lg:rounded-none lg:border-r lg:border-border-light lg:px-2 lg:py-4 lg:shadow-none ${CARD_SHADOW}`}
        >
          <RailLink href={productPickerHref} label="Termék" icon={ICONS.bag} tourId="product" />
          <RailButton
            label="Minta"
            tourId="clip"
            icon={ICONS.clip}
            active={tool === "clip"}
            onClick={() => toggle("clip")}
          />
          <RailButton
            label="Kép"
            tourId="img"
            icon={upload.isUploading ? ICONS.spinner : ICONS.img}
            active={tool === "img"}
            onClick={() => toggle("img")}
          />
          <RailButton
            label="Szöveg"
            tourId="text"
            icon={ICONS.txt}
            active={false}
            onClick={() => {
              onToolUse?.();
              setTool(null);
              onAddText();
            }}
          />
          {/* Restarts the tour; on desktop it sits at the bottom of the rail. */}
          <button
            type="button"
            data-tour="help"
            onClick={() => {
              setTool(null);
              useGuideStore.getState().openTour();
            }}
            className={`${RAIL_ITEM_CLASS} text-muted lg:self-end`}
          >
            <span className="grid h-9 w-9 place-items-center rounded-full border-[1.5px] border-border-light bg-white text-base font-extrabold text-[#0b7fb6] transition-colors group-hover:border-brand-blue sm:h-11 sm:w-11 sm:text-lg">
              ?
            </span>
            Súgó
          </button>
        </nav>

        <section
          aria-label="Vászon"
          // Desktop: the stage itself never scrolls, so a mouse wheel over it scrolls the
          // product panel instead — in a short window that is where the options and the
          // cart button are. Not while a tool panel is open: the motif grid scrolls itself.
          // (Below lg the panel does not scroll and the page scrolls as usual.)
          onWheel={(e) => {
            if (tool === null) asideRef.current?.scrollBy({ top: e.deltaY });
          }}
          // Desktop: a flush white stage instead of the card (the product photos have a white
          // ground, so they blend in); the canvas grows to fill it.
          className={`relative flex min-w-0 flex-col rounded-3xl bg-white p-4 sm:p-5 lg:h-full lg:min-h-0 lg:rounded-none lg:shadow-none xl:p-6 ${CARD_SHADOW}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">{stageTop}</div>

          <div className="relative my-auto w-full py-4 lg:my-0 lg:min-h-0 lg:flex-1">{canvas}</div>
          {stageBelow}

          {/* Desktop keeps a fixed slot: the canvas is centred in the card, so a toolbar
              appearing below it must not move it under the pointer. Below lg the toolbar
              only pushes what is under the canvas, so no empty space is reserved. */}
          <div className="flex items-center justify-center lg:min-h-[52px]">{textToolbar}</div>

          {tool && (
            <div
              // Both panels open over the canvas card at every width. The motif library
              // covers the whole card on tablets and desktop; on phones it drops from the
              // top as tall as its grid. The upload box spans the card's top below lg and
              // is a small corner card on desktop.
              className={`flex flex-col rounded-3xl bg-white p-4 lg:p-5 ${
                tool === "clip"
                  ? // Desktop: a wide panel down the stage's left edge, beside the rail.
                    "absolute inset-x-3 top-3 z-30 sm:bottom-3 lg:right-auto lg:w-[820px] lg:max-w-[calc(100%-24px)] 2xl:w-[1040px] 2xl:p-6"
                  : "absolute inset-x-3 top-3 z-30 lg:right-auto lg:w-[340px] lg:max-w-[calc(100%-24px)]"
              } ${CARD_SHADOW}`}
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[17px] font-extrabold text-charcoal-dark">{TOOL_TITLES[tool]}</h2>
                <button
                  type="button"
                  onClick={() => setTool(null)}
                  aria-label="Bezárás"
                  className="grid h-8 w-8 place-items-center rounded-full bg-surface text-muted transition-colors hover:text-charcoal-dark"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {tool === "clip" ? (
                <ClipartPicker
                  onSelect={(svgUrl, darkSvgUrl) => {
                    onClipartSelect(svgUrl, darkSvgUrl);
                    setTool(null);
                  }}
                />
              ) : (
                <UploadDropzone upload={upload} onDone={() => setTool(null)} />
              )}
            </div>
          )}
        </section>

        <aside
          ref={asideRef}
          data-tour="options"
          className={`flex min-w-0 flex-col gap-5 rounded-3xl bg-white p-5 lg:h-full lg:overflow-y-auto lg:rounded-none lg:border-l lg:border-border-light lg:p-6 lg:shadow-none ${CARD_SHADOW}`}
        >
          {side}
        </aside>
      </div>

      {tourOpen && <DesignerTour onClose={() => useGuideStore.getState().closeTour()} />}
      {baseGuideOpen && (
        <BaseColorGuideModal onClose={() => useGuideStore.getState().closeBaseGuide()} />
      )}
    </div>
  );
}

// ── Rail ─────────────────────────────────────────────────────────────────────────

const RAIL_ITEM_CLASS =
  "group flex flex-col items-center gap-1 rounded-2xl py-1 text-[11px] font-semibold sm:text-xs lg:py-1.5";

function railIconClass(active: boolean): string {
  return `grid h-9 w-9 place-items-center rounded-full transition-colors sm:h-11 sm:w-11 ${
    active
      ? "bg-brand-blue text-white"
      : "bg-surface text-charcoal-dark group-hover:bg-border-light"
  }`;
}

function RailButton({
  label,
  tourId,
  icon,
  active,
  onClick,
}: {
  label: string;
  // The tour step that points at this button (data-tour).
  tourId: string;
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-tour={tourId}
      onClick={onClick}
      aria-pressed={active}
      className={`${RAIL_ITEM_CLASS} ${active ? "text-charcoal-dark" : "text-muted"}`}
    >
      <span className={railIconClass(active)}>{icon}</span>
      {label}
    </button>
  );
}

function RailLink({
  href,
  label,
  icon,
  tourId,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  tourId: string;
}) {
  return (
    <Link
      href={href}
      data-tour={tourId}
      title="Másik termék választása" className={`${RAIL_ITEM_CLASS} text-muted`}>
      <span className={railIconClass(false)}>{icon}</span>
      {label}
    </Link>
  );
}

// ── Upload ───────────────────────────────────────────────────────────────────────

function UploadDropzone({ upload, onDone }: { upload: WorkbenchUpload; onDone: () => void }) {
  const [dragging, setDragging] = useState(false);

  async function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (await upload.uploadFile(file))) onDone();
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`grid justify-items-center gap-2 rounded-[20px] border-[1.5px] border-dashed px-4 py-6 text-center text-[13px] text-muted transition-colors ${
          dragging ? "border-brand-blue bg-brand-blue/5" : "border-border-medium"
        }`}
      >
        <span className={`grid h-12 w-12 place-items-center rounded-full bg-white text-brand-blue ${CARD_SHADOW}`}>
          {upload.isUploading ? ICONS.spinner : ICONS.upload}
        </span>
        <b className="text-[15px] text-charcoal-dark">
          {upload.isUploading ? "Feltöltés…" : "Húzd ide a képed"}
        </b>
        <span>vagy</span>
        <button
          type="button"
          onClick={upload.pick}
          disabled={upload.isUploading}
          className="h-[34px] rounded-full border border-border-light bg-white px-3.5 text-[13px] font-semibold text-charcoal-dark transition-colors hover:border-brand-blue disabled:opacity-50"
        >
          Fájl kiválasztása
        </button>
        <span>PNG, JPG vagy WebP</span>
      </div>
      {upload.error ? (
        <p className="mt-2.5 text-[13px] text-error">{upload.error}</p>
      ) : (
        <p className="mt-2.5 text-xs text-muted">Átlátszó hátterű PNG-vel lesz a legszebb.</p>
      )}
    </div>
  );
}

// ── Side card parts ──────────────────────────────────────────────────────────────

// The product at the top of the side card, with a link back to the product choice.
export function DesignerProductHeader({
  changeHref,
  name,
  subtitle,
  imageUrl,
}: {
  // The product chooser, as the rail's Termék button.
  changeHref: string;
  name: string;
  subtitle: string;
  imageUrl: string | null;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-[52px] w-[52px] flex-none place-items-center overflow-hidden rounded-[14px] bg-surface">
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="h-full w-full object-contain p-1" />
        )}
      </span>
      <span className="min-w-0">
        <b className="block truncate text-[17px] font-bold text-charcoal-dark">{name}</b>
        {subtitle && <span className="block truncate text-[13px] text-muted">{subtitle}</span>}
      </span>
      <Link
        href={changeHref}
        className="ml-auto flex-none text-[13px] font-semibold text-brand-blue hover:underline"
      >
        Csere
      </Link>
    </div>
  );
}

// Price breakdown and the cart button, pushed to the bottom of the side card so it ends
// level with the canvas card. On desktop the side card scrolls in a short window; this
// block then stays pinned to its bottom, so the cart button is always in view.
export function DesignerCheckout({
  productLabel,
  price,
  printFee,
  error,
  disabled,
  isSaving,
  onAddToCart,
  isEditing = false,
  notice = null,
  printIncluded = false,
}: {
  productLabel: string;
  price: number | null;
  printFee: number;
  error: string | null;
  disabled: boolean;
  isSaving: boolean;
  onAddToCart: () => void;
  // A cart line is being edited: the button updates that line instead of adding one.
  isEditing?: boolean;
  // A note about the edit (the saved design could not be loaded), or what is missing.
  notice?: string | null;
  // Photo products: the printing is part of the product price, not a fee of its own.
  printIncluded?: boolean;
}) {
  return (
    <div className="mt-auto grid gap-3 lg:sticky lg:-bottom-6 lg:-mx-6 lg:-mb-6 lg:bg-white lg:px-6 lg:pb-6 lg:pt-3">
      {price !== null && price > 0 && (
        <div className="grid gap-1.5 rounded-[18px] bg-surface px-4 py-3.5 text-[13px] text-muted">
          <div className="flex justify-between gap-3">
            <span>{productLabel}</span>
            <span className="whitespace-nowrap">{formatHuf(price)}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span>Nyomtatás</span>
            <span className="whitespace-nowrap">
              {printIncluded ? "Az árban" : printFee > 0 ? formatHuf(printFee) : "-"}
            </span>
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-3 border-t border-border-light pt-2 text-lg font-extrabold text-charcoal-dark">
            <span>Összesen</span>
            <span className="whitespace-nowrap">{formatHuf(price + printFee)}</span>
          </div>
        </div>
      )}
      {notice && <p className="text-sm text-muted">{notice}</p>}
      {error && <p className="text-sm text-error">{error}</p>}
      <button
        type="button"
        onClick={onAddToCart}
        disabled={disabled}
        className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand-blue px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100"
      >
        {ICONS.cart}
        {isSaving ? "Mentés…" : isEditing ? "Kosár frissítése" : "Kosárba"}
      </button>
    </div>
  );
}

// The preview switch above the canvas. Off: "Előnézet" — show the product without the
// print area guide and the selection. On: a filled "Szerkesztés" button that goes back.
export function PreviewToggle({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      data-tour="preview"
      onClick={() => onChange(!on)}
      aria-pressed={on}
      title={on ? "Vissza a szerkesztéshez" : "A termék megtekintése segédvonalak nélkül"}
      className={`inline-flex h-[42px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
        on
          ? "bg-brand-blue text-white hover:brightness-95"
          : "bg-surface text-charcoal-dark hover:bg-border-light"
      }`}
    >
      {on ? ICONS.pencil : ICONS.eye}
      {on ? "Szerkesztés" : "Előnézet"}
    </button>
  );
}

// Capsule switch (Elöl / Hátul, Világos / Sötét termékre), as on the product page photo.
export function SegmentedSwitch<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  // icon: a small mark before the label (the Világos / Sötét termékre colour dots).
  options: { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-1 rounded-full bg-surface p-1">
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={on}
            // With an icon (the colour dots) the segments are a little narrower on phones.
            className={`inline-flex h-[34px] items-center gap-[7px] whitespace-nowrap rounded-full text-[13px] font-semibold transition-colors ${
              option.icon ? "px-3 sm:px-4" : "px-4"
            } ${
              on
                ? "bg-white text-charcoal-dark shadow-[0_1px_2px_rgb(16_24_40/0.12)]"
                : "text-muted hover:text-charcoal-dark"
            }`}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Icons (solid, like the storefront's) ─────────────────────────────────────────

const iconClass = "h-5 w-5 flex-none";

const ICONS = {
  bag: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path d="M6 7V6a6 6 0 0 1 12 0v1h3l-1 14H4L3 7Zm2 0h8V6a4 4 0 0 0-8 0Z" fill="currentColor" fillRule="evenodd" />
    </svg>
  ),
  clip: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path d="M4 4h7v7H4Zm9 0h7v7h-7ZM4 13h7v7H4Zm12.5 0a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" fill="currentColor" />
    </svg>
  ),
  img: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path
        d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 13h14l-4.5-6-3.5 4.5-2.5-3Zm3-9a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  ),
  txt: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path d="M4 4h16v4h-2.5V6.5h-4v11H16V20H8v-2.5h2.5v-11h-4V8H4Z" fill="currentColor" />
    </svg>
  ),
  upload: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path d="M12 3 6.5 8.5l1.4 1.4L11 6.8V16h2V6.8l3.1 3.1 1.4-1.4ZM4 18h16v3H4Z" fill="currentColor" />
    </svg>
  ),
  spinner: (
    <svg viewBox="0 0 24 24" className={`${iconClass} animate-spin`} aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-6.2-8.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  ),
  eye: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
      <path
        d="M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7Zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  ),
  pencil: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
      <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Zm2-2 4 4-1.5 1.5-4-4Z" fill="currentColor" />
    </svg>
  ),
  cart: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
      <path d="M3 4h2l2.2 11h11l2-8H6.3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="19.5" r="1.6" fill="currentColor" />
      <circle cx="17" cy="19.5" r="1.6" fill="currentColor" />
    </svg>
  ),
};
