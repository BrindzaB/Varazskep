"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  PRODUCT_CARD_CLASS,
  PRODUCT_CARD_IMAGE_INSET_CLASS,
} from "@/components/shop/productCardStyles";

interface PickerProduct {
  /** Malfini code, shown under the name; null for our own products. */
  code: string | null;
  /** The designer URL for this product. */
  href: string;
  name: string;
  categoryName: string;
  imageUrl: string;
  genderCode: string | null;
}

interface ProductPickerPanelProps {
  products: PickerProduct[];
}

const GENDER_LABELS: Record<string, string> = {
  GENTS: "Férfi",
  LADIES: "Női",
  UNISEX: "Uniszex",
  KIDS: "Gyerek",
  "GENTS/KIDS": "Férfi/Gyerek",
  "UNISEX/KIDS": "Uniszex/Gyerek",
};

// The product chooser over the blurred designer on /designer: a grey, 28px-rounded sheet
// holding the same white cards as the Termékek page.
export default function ProductPickerPanel({ products }: ProductPickerPanelProps) {
  const router = useRouter();

  function handleClose() {
    router.back();
  }

  useEffect(() => {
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
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-picker-title"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-surface shadow-[0_24px_64px_rgb(16_24_40/0.28)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-5 sm:px-7 sm:pt-7">
          <div>
            <h2
              id="product-picker-title"
              className="text-xl font-extrabold text-charcoal-dark sm:text-2xl"
            >
              Válassz terméket
            </h2>
            <p className="mt-1 text-sm text-muted">
              Erre a termékre készül majd a terved.
            </p>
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
        <div className="flex-1 overflow-y-auto px-5 pb-6 pt-4 sm:px-7 sm:pb-7">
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
                    <button
                      type="button"
                      onClick={() => router.push(product.href)}
                      className={`${PRODUCT_CARD_CLASS} text-left`}
                    >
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
                    </button>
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
