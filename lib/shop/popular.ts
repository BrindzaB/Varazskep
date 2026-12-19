// The "Népszerű termékek" list mixes Malfini and local products in one ordered list, so
// each entry is a typed key: "malfini:<code>" | "local:<productId>". Pure — no DB access.

export type PopularKey =
  | { source: "malfini"; code: string }
  | { source: "local"; productId: string };

export function popularKey(ref: PopularKey): string {
  return ref.source === "malfini"
    ? `malfini:${ref.code}`
    : `local:${ref.productId}`;
}

/** Parses a stored/submitted key; null when malformed. */
export function parsePopularKey(key: string): PopularKey | null {
  const match = /^(malfini|local):(.+)$/.exec(key);
  if (!match) return null;
  return match[1] === "malfini"
    ? { source: "malfini", code: match[2] }
    : { source: "local", productId: match[2] };
}

/** The Malfini codes on the popular list, in list order. */
export function popularMalfiniCodes(keys: string[]): string[] {
  return keys.flatMap((key) => {
    const ref = parsePopularKey(key);
    return ref?.source === "malfini" ? [ref.code] : [];
  });
}

/**
 * Orders items by the popular list: the listed ones first, in list order, then the
 * unlisted ones in their original order. The designer picker and the order form use it,
 * so the products the admin marks popular lead everywhere.
 */
export function orderByPopular<T>(
  items: T[],
  keyOf: (item: T) => string,
  popularKeys: string[]
): T[] {
  const rank = new Map(popularKeys.map((key, i) => [key, i]));
  const listed = items
    .filter((item) => rank.has(keyOf(item)))
    .sort((a, b) => (rank.get(keyOf(a)) ?? 0) - (rank.get(keyOf(b)) ?? 0));
  const unlisted = items.filter((item) => !rank.has(keyOf(item)));
  return [...listed, ...unlisted];
}
