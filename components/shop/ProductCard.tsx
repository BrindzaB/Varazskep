"use client";

import { useState } from "react";
import Link from "next/link";
import { formatHuf, getMinPrice } from "@/lib/utils/format";
import { COLOR_MAP } from "@/lib/utils/colors";
import type { ProductWithVariants } from "@/lib/services/product";
import {
  PRODUCT_CARD_BADGE_CLASS,
  PRODUCT_CARD_CLASS,
  PRODUCT_CARD_IMAGE_FULL_CLASS,
} from "@/components/shop/productCardStyles";

interface ProductCardProps {
  product: ProductWithVariants;
  // Shows the "Népszerű" badge (the popular row on the Termékek page).
  popular?: boolean;
}

export default function ProductCard({ product, popular = false }: ProductCardProps) {
  const minPrice = getMinPrice(product.variants);
  const uniqueColors = Array.from(new Set(product.variants.map((v) => v.color)));

  // Per-colour images come from the variants (DB). First variant of each colour
  // that carries an image wins; colours without one fall back to product.imageUrl.
  const colorImages: Record<string, string> = {};
  for (const v of product.variants) {
    if (v.imageUrl && !colorImages[v.color]) colorImages[v.color] = v.imageUrl;
  }

  const defaultImage =
    colorImages[uniqueColors[0] ?? ""] ?? product.imageUrl ?? null;

  const [displayImageUrl, setDisplayImageUrl] = useState<string | null>(defaultImage);

  function handleSwatchEnter(color: string) {
    if (colorImages[color]) setDisplayImageUrl(colorImages[color]);
  }

  function handleSwatchLeave() {
    setDisplayImageUrl(defaultImage);
  }

  return (
    <Link
      href={`/products/${product.slug}`}
      className={PRODUCT_CARD_CLASS}
    >
      {/* Product image — 1:1 aspect ratio */}
      <div className="relative aspect-square w-full overflow-hidden bg-white">
        {popular && <span className={PRODUCT_CARD_BADGE_CLASS}>Népszerű</span>}
        {displayImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayImageUrl}
            alt={product.name}
            className={PRODUCT_CARD_IMAGE_FULL_CLASS}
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

      {/* Card body: same layout as the Malfini card — name and price on one line,
          description and colours under them. The whole card is the link. */}
      <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3.5 pt-3 sm:px-4 sm:pb-4 sm:pt-4">
        {/* The price always shares the name's line: a long name wraps instead. */}
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 hyphens-auto text-sm font-bold leading-snug [overflow-wrap:anywhere] sm:text-[15px] text-charcoal-dark">
            {product.name}
          </h2>
          <p className="shrink-0 whitespace-nowrap text-[13px] font-bold leading-snug sm:text-[15px] text-charcoal-dark">
            {formatHuf(minPrice)}
            {product.variants.length > 1 && (
              <span className="font-normal text-muted">-tól</span>
            )}
          </p>
        </div>

        {product.description && (
          <p className="line-clamp-2 text-[13px] text-muted">{product.description}</p>
        )}

        {/* Color swatches — max 4 visible, remainder shown as "+x". A single colour
            (e.g. a white mug) is no choice, so no swatch. */}
        {uniqueColors.length > 1 && (
          <div className="mt-auto flex items-center justify-end gap-1">
            {uniqueColors.slice(0, 4).map((color) => (
              <span
                key={color}
                title={color}
                style={{ backgroundColor: COLOR_MAP[color] ?? "#9ca3af" }}
                className="h-4 w-4 cursor-pointer rounded-full ring-1 ring-black/10"
                onMouseEnter={() => handleSwatchEnter(color)}
                onMouseLeave={handleSwatchLeave}
              />
            ))}
            {uniqueColors.length > 4 && (
              <span className="text-xs text-muted">+{uniqueColors.length - 4}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
