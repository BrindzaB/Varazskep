"use client";

import { useState } from "react";
import Link from "next/link";
import { formatHuf } from "@/lib/utils/format";
import type { MalfiniProduct, MalfiniVariant } from "@/lib/malfini/types";
import { GENDER_LABELS } from "@/lib/malfini/genderLabels";
import {
  PRODUCT_CARD_BADGE_CLASS,
  PRODUCT_CARD_CLASS,
  PRODUCT_CARD_IMAGE_INSET_CLASS,
} from "@/components/shop/productCardStyles";

interface MalfiniProductCardProps {
  product: MalfiniProduct;
  minPrice: number;
  // Shows the "Népszerű" badge (the popular row on the Termékek page).
  popular?: boolean;
}

function getFrontImage(variant: MalfiniVariant): string | null {
  return variant.images.find((i) => i.viewCode === "a")?.link ?? null;
}

export default function MalfiniProductCard({
  product,
  minPrice,
  popular = false,
}: MalfiniProductCardProps) {
  // Only variants with a front image — mirrors the filter used on the detail page.
  const visibleVariants = product.variants.filter((v) =>
    v.images.some((i) => i.viewCode === "a"),
  );
  const defaultVariant = visibleVariants[0] ?? null;

  const [hoveredVariant, setHoveredVariant] = useState<MalfiniVariant | null>(null);

  // Férfi / Női / Gyerek / Uniszex — local products (mugs etc.) have no gender and show none.
  const genderLabel = product.genderCode ? GENDER_LABELS[product.genderCode] : undefined;

  const imageUrl = getFrontImage(hoveredVariant ?? defaultVariant ?? product.variants[0])
    ?? getFrontImage(defaultVariant ?? product.variants[0])
    ?? null;

  return (
    <Link
      href={`/products/malfini/${product.code}`}
      className={PRODUCT_CARD_CLASS}
    >
      {/* Product image — 1:1 aspect ratio */}
      <div className="relative aspect-square w-full overflow-hidden bg-white">
        {popular && <span className={PRODUCT_CARD_BADGE_CLASS}>Népszerű</span>}
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={product.name}
            className={PRODUCT_CARD_IMAGE_INSET_CLASS}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-border-medium"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
        )}
      </div>

      {/* Card body: name and price on one line, gender and colours under them. The
          whole card is the link, so no separate button. */}
      <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3.5 pt-3 sm:px-4 sm:pb-4 sm:pt-4">
        {/* The price always shares the name's line: a long name wraps, the price
            never moves under it. The model code goes under the name. */}
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 hyphens-auto text-sm font-bold leading-snug [overflow-wrap:anywhere] sm:text-[15px] text-charcoal-dark">
            {product.name}
            <span className="block text-xs font-normal text-muted">{product.code}</span>
          </h2>
          <p className="shrink-0 whitespace-nowrap text-[13px] font-bold leading-snug sm:text-[15px] text-charcoal-dark">
            {minPrice > 0 ? (
              <>
                {formatHuf(minPrice)}
                <span className="font-normal text-muted">-tól</span>
              </>
            ) : (
              "-"
            )}
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-[13px] text-muted">{genderLabel ?? ""}</span>
          {/* Color swatches — max 4 visible, remainder shown as "+x" */}
          {visibleVariants.length > 0 && (
            <div className="flex items-center gap-1">
              {visibleVariants.slice(0, 4).map((v) => (
                <img
                  key={v.code}
                  src={v.colorIconLink}
                  alt={v.name}
                  title={v.name}
                  onMouseEnter={() => setHoveredVariant(v)}
                  onMouseLeave={() => setHoveredVariant(null)}
                  className="h-4 w-4 cursor-pointer rounded-full object-cover ring-1 ring-black/10"
                />
              ))}
              {visibleVariants.length > 4 && (
                <span className="text-xs text-muted">+{visibleVariants.length - 4}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
