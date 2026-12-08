// The slice of a Malfini product that a product card and the storefront filters need.
// The sync stores it in MalfiniProduct.card, so listing pages (Termékek, the landing
// pages, "Ehhez hasonlók") read ~1 KB per product instead of the full ~22 KB record.

import { getProductDesignConfig } from "./categoryConfig";
import type { MalfiniProduct } from "./types";

export interface MalfiniCardVariant {
  code: string;
  name: string; // colour name
  colorIconLink: string;
  frontImage: string; // the variant's "a" (front) photo
}

export interface MalfiniProductCard {
  code: string;
  name: string;
  categoryCode: string;
  categoryName: string;
  genderCode: string | null;
  // Only the variants that have a front photo, in catalogue order.
  variants: MalfiniCardVariant[];
  // The SKU whose price the card shows as "X Ft-tól": the first variant's first size,
  // taken from the full variant list (not only the photographed ones).
  priceSku: string | null;
}

export function toProductCard(p: MalfiniProduct): MalfiniProductCard {
  const variants: MalfiniCardVariant[] = [];
  for (const v of p.variants) {
    const front = v.images.find((i) => i.viewCode === "a")?.link;
    if (front) {
      variants.push({
        code: v.code,
        name: v.name,
        colorIconLink: v.colorIconLink,
        frontImage: front,
      });
    }
  }
  return {
    code: p.code,
    name: p.name,
    categoryCode: p.categoryCode,
    categoryName: p.categoryName,
    genderCode: p.genderCode ?? null,
    variants,
    priceSku: p.variants[0]?.nomenclatures[0]?.productSizeCode ?? null,
  };
}

/**
 * Whether the product is listed on the storefront: it has a designer config and at
 * least one variant has a front photo for the card.
 */
export function isStorefrontCard(card: MalfiniProductCard): boolean {
  return getProductDesignConfig(card) !== null && card.variants.length > 0;
}
