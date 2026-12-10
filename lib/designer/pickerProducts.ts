import { getActiveProducts } from "@/lib/services/product";
import { getFeaturedMalfiniCodes } from "@/lib/services/featured";
import { getMockupConfig } from "@/lib/designer/mockupConfig";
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

// The admin-editable featured Malfini products first, then every active local product
// that has a designer template (mugs, pillow, …), each on its first front/colour photo.
export async function getPickerProducts(): Promise<PickerProducts> {
  const [malfiniProducts, localProducts] = await Promise.all([
    getFeaturedMalfiniCodes().then(getShownProductsByCodes),
    getActiveProducts(),
  ]);

  const malfiniCards = malfiniProducts.flatMap((p) => {
    const variant = p.variants.find((v) => v.images.some((i) => i.viewCode === "a"));
    const imageUrl = variant?.images.find((i) => i.viewCode === "a")?.link;
    if (!imageUrl) return [];
    return [
      {
        code: p.code,
        href: `/designer?code=${p.code}`,
        name: p.name,
        categoryName: malfiniCategoryLabel(p),
        imageUrl,
        genderCode: p.genderCode ?? null,
      },
    ];
  });

  const localCards = localProducts.flatMap((p) => {
    if (!getMockupConfig(p.mockupType)) return [];
    const imageUrl = p.variants.find((v) => v.imageUrl)?.imageUrl ?? p.imageUrl;
    if (!imageUrl) return [];
    return [
      {
        code: null,
        href: `/designer?slug=${encodeURIComponent(p.slug)}`,
        name: p.name,
        categoryName: p.category ?? "",
        imageUrl,
        genderCode: null,
      },
    ];
  });

  return { products: [...malfiniCards, ...localCards], malfiniProducts };
}

