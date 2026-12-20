import { getActiveProducts } from "@/lib/services/product";
import { getPopularProductKeys } from "@/lib/services/popular";
import { orderByPopular, popularMalfiniCodes } from "@/lib/shop/popular";
import { isDesignableMockup } from "@/lib/designer/mockupConfig";
import { getShownProductsByCodes } from "@/lib/malfini/catalog";
import { malfiniCategoryLabel } from "@/lib/malfini/categoryConfig";
import type { MalfiniProduct } from "@/lib/malfini/types";

// One card of the designer's product chooser ("Válassz terméket" on /designer, "Mire
// tegyük?" on /mintak). Both list the same products so a motif can go on anything the
// designer offers.
export interface PickerProduct {
  /** Malfini code, shown under the name; null for our own products. */
  code: string | null;
  /** The designer URL for this product, without a motif. */
  href: string;
  name: string;
  categoryName: string;
  imageUrl: string;
  genderCode: string | null;
}

export interface PickerProducts {
  products: PickerProduct[];
  // The Malfini products behind the cards, for the designer's blurred background.
  malfiniProducts: MalfiniProduct[];
}

// The Malfini products on the admin's popular list, plus every active local product
// that has a designer template (mugs, pillow, …), each on its first front/colour photo.
// Popular products lead, in list order; the other local products follow.
export async function getPickerProducts(): Promise<PickerProducts> {
  const [popularKeys, localProducts] = await Promise.all([
    getPopularProductKeys(),
    getActiveProducts(),
  ]);
  const malfiniProducts = await getShownProductsByCodes(popularMalfiniCodes(popularKeys));

  // Each card with its popular-list key ("malfini:<code>" | "local:<id>") for ordering.
  const malfiniCards = malfiniProducts.flatMap((p) => {
    const variant = p.variants.find((v) => v.images.some((i) => i.viewCode === "a"));
    const imageUrl = variant?.images.find((i) => i.viewCode === "a")?.link;
    if (!imageUrl) return [];
    const card: PickerProduct = {
      code: p.code,
      href: `/designer?code=${p.code}`,
      name: p.name,
      categoryName: malfiniCategoryLabel(p),
      imageUrl,
      genderCode: p.genderCode ?? null,
    };
    return [{ key: `malfini:${p.code}`, card }];
  });

  const localCards = localProducts.flatMap((p) => {
    if (!isDesignableMockup(p.mockupType)) return [];
    const imageUrl = p.variants.find((v) => v.imageUrl)?.imageUrl ?? p.imageUrl;
    if (!imageUrl) return [];
    const card: PickerProduct = {
      code: null,
      href: `/designer?slug=${encodeURIComponent(p.slug)}`,
      name: p.name,
      categoryName: p.category ?? "",
      imageUrl,
      genderCode: null,
    };
    return [{ key: `local:${p.id}`, card }];
  });

  const products = orderByPopular(
    [...malfiniCards, ...localCards],
    (entry) => entry.key,
    popularKeys
  ).map((entry) => entry.card);

  return { products, malfiniProducts };
}

