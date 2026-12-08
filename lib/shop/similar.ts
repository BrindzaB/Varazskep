// "Ehhez hasonlók" on the product detail page: other products of the same storefront
// category. Ranked: the admin's popular list first, then catalogue order (stable sort).
// Malfini products are ranked in the database query: lib/malfini/catalog.ts getSimilarCards.

// Six: one full row on wide screens, two rows of three on tablets, three of two on phones.
export const SIMILAR_LIMIT = 6;

function rank<T>(items: T[], score: (item: T) => number): T[] {
  return items
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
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
