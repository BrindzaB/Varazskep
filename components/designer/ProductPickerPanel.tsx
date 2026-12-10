"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PRODUCT_CARD_CLASS,
  PRODUCT_CARD_IMAGE_INSET_CLASS,
} from "@/components/shop/productCardStyles";
import type { PickerProduct } from "@/lib/designer/pickerProducts";
import { withClipart } from "@/lib/designer/clipartLink";

// The motif the products are offered for ("Mire tegyük?").
export interface PickerMotif {
  id: string;
  name: string;
  svgUrl: string;
}

interface ProductPickerPanelProps {
  products: PickerProduct[];
  // With a motif the panel asks "Mire tegyük?" and every card opens the designer with the
  // motif already on it. Without one it is the designer's plain product choice.
  motif?: PickerMotif | null;
  // Closing: on /mintak the panel is a dialog over the page, so it just closes. On
  // /designer it is the page itself, so closing goes back where the customer came from.
  onClose?: () => void;
}

const GENDER_LABELS: Record<string, string> = {
  GENTS: "Férfi",
  LADIES: "Női",
  UNISEX: "Uniszex",
  KIDS: "Gyerek",
  "GENTS/KIDS": "Férfi/Gyerek",
  "UNISEX/KIDS": "Uniszex/Gyerek",
};

// The product chooser: a grey, 28px-rounded sheet holding the same white cards as the
// Termékek page. Shown over the blurred designer on /designer and over the motif grid on
// /mintak, so the customer meets one product list wherever they start.
export default function ProductPickerPanel({ products, motif, onClose }: ProductPickerPanelProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);

  function handleClose() {
    if (onClose) return onClose();
    // Opened straight from a link or bookmark there is nothing to go back to: Back would
    // leave the shop, so the product list is the way out instead.
    if (window.history.length > 1) router.back();
    else router.push("/products");
  }

  // The page under the dialog must not scroll while it is open. The scrollbar's width is
  // kept as padding, so the page does not jump sideways when it disappears.
  useEffect(() => {
    const { body, documentElement } = document;
    const scrollbar = window.innerWidth - documentElement.clientWidth;
    const previous = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
    };
  }, []);

  useEffect(() => {
    dialogRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6"
      onClick={handleClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-picker-title"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-surface shadow-[0_24px_64px_rgb(16_24_40/0.28)] outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-5 sm:px-7 sm:pt-7">
          <div className="flex min-w-0 items-center gap-4">
            {motif && (
              <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl bg-white sm:h-16 sm:w-16">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={motif.svgUrl} alt="" className="h-[78%] w-[78%] object-contain" />
              </span>
            )}
            <div className="min-w-0">
              <h2
                id="product-picker-title"
                className="text-xl font-extrabold text-charcoal-dark sm:text-2xl"
              >
                {motif ? "Mire tegyük?" : "Válassz terméket"}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {motif ? (
                  <>
                    <b className="font-semibold text-charcoal-dark">{motif.name}</b> – a
                    tervezőben már rajta lesz, ott mozgathatod és írhatsz mellé.
                  </>
                ) : (
                  <>
                    Erre a termékre készül majd a terved.{" "}
                    <Link href="/mintak" className="font-semibold text-brand-blue hover:underline">
                      Nincs még ötleted? Kezdj egy mintával
                    </Link>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Bezárás"
            className="grid h-10 w-10 flex-none place-items-center rounded-full bg-white text-muted shadow-[0_0_0_1px_rgb(16_24_40/0.06),0_2px_6px_rgb(16_24_40/0.08)] transition-colors hover:text-charcoal-dark"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Padded all round so the cards' hover shadow is not clipped by the scroller. */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-4 sm:px-7 sm:pb-7">
          {products.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">
              Nem sikerült betölteni a termékeket.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {products.map((product) => {
                const gender = product.genderCode
                  ? (GENDER_LABELS[product.genderCode] ?? product.genderCode)
                  : null;
                return (
                  <li key={product.href} className="flex">
                    <Link href={withClipart(product.href, motif?.id)} className={PRODUCT_CARD_CLASS}>
                      <div className="aspect-square w-full overflow-hidden bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className={PRODUCT_CARD_IMAGE_INSET_CLASS}
                        />
                      </div>
                      <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3.5 pt-3 sm:px-4 sm:pb-4">
                        <h3 className="text-sm font-bold leading-snug text-charcoal-dark sm:text-[15px]">
                          {product.name}
                          {product.code && (
                            <span className="block text-xs font-normal text-muted">
                              {product.code}
                            </span>
                          )}
                        </h3>
                        <p className="mt-auto text-[13px] text-muted">
                          {product.categoryName}
                          {gender && ` · ${gender}`}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
