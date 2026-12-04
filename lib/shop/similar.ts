import type { MalfiniProduct } from "@/lib/malfini/types";
import { malfiniCategoryKey } from "@/lib/malfini/categoryConfig";
import { isStorefrontClothing } from "@/lib/malfini/storefront";

// "Ehhez hasonlók" on the product detail page: other products of the same storefront
// category. Ranked: same gender first, then the admin's popular list, then catalogue
// order (stable sort).

export const SIMILAR_LIMIT = 4;

function rank<T>(items: T[], score: (item: T) => number): T[] {
  return items
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}

export function pickSimilarMalfini(
  product: MalfiniProduct,
  catalog: MalfiniProduct[],
  popularKeys: string[],
): MalfiniProduct[] {
  const category = malfiniCategoryKey(product);
  const popular = new Set(popularKeys);
  const candidates = catalog.filter(
    (p) =>
      p.code !== product.code &&
      malfiniCategoryKey(p) === category &&
      isStorefrontClothing(p),
  );
  return rank(
    candidates,
    (p) =>
      (product.genderCode && p.genderCode === product.genderCode ? 2 : 0) +
      (popular.has(`malfini:${p.code}`) ? 1 : 0),
  ).slice(0, SIMILAR_LIMIT);
}

export function pickSimilarLocal<T extends { id: string; category: string | null }>(
  product: T,
  products: T[],
  popularKeys: string[],
): T[] {
  if (!product.category) return [];
  const popular = new Set(popularKeys);
  const candidates = products.filter(
    (p) => p.id !== product.id && p.category === product.category,
  );
  return rank(candidates, (p) => (popular.has(`local:${p.id}`) ? 1 : 0)).slice(
    0,
    SIMILAR_LIMIT,
  );
}
