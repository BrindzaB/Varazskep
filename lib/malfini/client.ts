// Malfini REST API v4 client: the HTTP calls only. Server-side only.
//
// Customer-facing pages do not call the catalogue or price endpoints: those are read
// from our own database (lib/malfini/catalog.ts), which lib/malfini/sync.ts refreshes.
// The only live calls on a page are the small per-product ones: stock
// (getLiveAvailabilities) and, in the admin, recommended prices.
//
// Endpoints and parameters: https://api.malfini.com/swagger/v4/swagger.json. Every list
// endpoint takes `productCodes` (comma-separated 3-char codes; all products if absent).

import { clearCachedToken, getMalfiniToken } from "./auth";
import type {
  MalfiniAvailability,
  MalfiniProduct,
  MalfiniProductPrice,
  MalfiniRecommendedPrice,
} from "./types";

const BASE = () => process.env.MALFINI_API_URL ?? "https://api.malfini.com";

/**
 * GET with Bearer auth. A 401 clears the token and retries exactly once.
 * `revalidate` (seconds) puts the response in Next's data cache; omit it for no-store,
 * which large responses need (the data cache rejects entries over 2 MB).
 */
async function malfiniGet<T>(
  path: string,
  options: { revalidate?: number; timeoutMs?: number } = {},
  attempt = 0
): Promise<T> {
  const token = await getMalfiniToken();
  const res = await fetch(`${BASE()}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    ...(options.revalidate !== undefined
      ? { next: { revalidate: options.revalidate } }
      : { cache: "no-store" as const }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
  });

  if (res.status === 401 && attempt === 0) {
    // The token may expire server-side before our TTL: clear it and retry once.
    clearCachedToken();
    return malfiniGet<T>(path, options, 1);
  }
  if (!res.ok) {
    throw new Error(`Malfini API error ${res.status} for ${path.split("?")[0]}`);
  }
  return res.json() as Promise<T>;
}

function codesQuery(productCodes: string[]): string {
  return encodeURIComponent(productCodes.join(","));
}

/** Full product records for the given codes. Used by the sync, in batches. */
export async function fetchMalfiniProducts(
  productCodes: string[]
): Promise<MalfiniProduct[]> {
  if (productCodes.length === 0) return [];
  const data = await malfiniGet<unknown>(
    `/api/v4/product?language=hu&productCodes=${codesQuery(productCodes)}`
  );
  return Array.isArray(data) ? (data as MalfiniProduct[]) : [];
}

/**
 * Stock rows, future (inbound) stock included. Without codes it returns every SKU
 * (~1.3 MB, under a second), which the sync also uses to discover the product codes.
 */
export async function fetchMalfiniAvailabilities(
  productCodes?: string[],
  options: { revalidate?: number; timeoutMs?: number } = {}
): Promise<MalfiniAvailability[]> {
  const filter = productCodes ? `&productCodes=${codesQuery(productCodes)}` : "";
  const data = await malfiniGet<unknown>(
    `/api/v4/product/availabilities?includeFuture=true${filter}`,
    options
  );
  return Array.isArray(data) ? (data as MalfiniAvailability[]) : [];
}

/**
 * Our net purchase prices, one row per SKU and quantity break (~3.4 MB for all SKUs).
 * Verified against a real invoice: order KT18039054 bought SKU 1340015 at 10 pieces for
 * unitNetPrice 1189 HUF, exactly the `limit: 10` tier.
 */
export async function fetchMalfiniPrices(): Promise<MalfiniProductPrice[]> {
  const data = await malfiniGet<unknown>(`/api/v4/product/prices`);
  return Array.isArray(data) ? (data as MalfiniProductPrice[]) : [];
}

/**
 * Live stock for a few products, for product pages and the designer. Small response,
 * kept in Next's data cache for 5 minutes. Throws on failure: the caller
 * (catalog.getAvailabilities) falls back to the synced stock.
 */
export async function getLiveAvailabilities(
  productCodes: string[]
): Promise<MalfiniAvailability[]> {
  if (productCodes.length === 0) return [];
  return fetchMalfiniAvailabilities(productCodes, {
    revalidate: 300,
    timeoutMs: 8_000,
  });
}

// Malfini's recommended retail prices for the given products (admin reference only).
export async function getRecommendedPrices(
  productCodes: string[]
): Promise<MalfiniRecommendedPrice[]> {
  if (productCodes.length === 0) return [];
  try {
    const data = await malfiniGet<unknown>(
      `/api/v4/product/recommended-prices?productCodes=${codesQuery(productCodes)}`,
      { revalidate: 300, timeoutMs: 15_000 }
    );
    return Array.isArray(data) ? (data as MalfiniRecommendedPrice[]) : [];
  } catch (err) {
    console.error("[Malfini] getRecommendedPrices failed:", err);
    return [];
  }
}

// Builds a Record<productSizeCode, retailPriceHuf> from Malfini recommended prices.
// Currency-aware: skips EUR→HUF conversion when the API already returns HUF prices.
// Rounds to nearest 10 HUF.
export function buildPriceMap(
  prices: MalfiniRecommendedPrice[],
  convertEurToHuf: (eur: number) => number
): Record<string, number> {
  return Object.fromEntries(
    prices.map((p) => {
      const huf = p.currency === "HUF" ? p.price : convertEurToHuf(p.price);
      return [p.productSizeCode, Math.round(huf / 10) * 10];
    })
  );
}

// Record<productSizeCode, quantity>, summing every row of a SKU (inbound stock comes as
// extra rows with later dates).
export function buildAvailabilityMap(
  availabilities: MalfiniAvailability[]
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const a of availabilities) {
    map[a.productSizeCode] = (map[a.productSizeCode] ?? 0) + a.quantity;
  }
  return map;
}

/** A net purchase price in HUF, rounded: HUF prices as they are, others converted. */
export function costToHuf(
  price: number,
  currency: string | null,
  convertEurToHuf: (eur: number) => number
): number {
  return Math.round(currency === "HUF" ? price : convertEurToHuf(price));
}

/**
 * Collapses the quantity-break rows into one net price per SKU, keeping the LOWEST
 * quantity tier: the price we pay when restocking a single customer order. Bulk
 * purchases only ever beat it, so margins computed from it are a conservative floor.
 */
export function lowestTierPrices(
  rows: MalfiniProductPrice[]
): Map<string, { price: number; currency: string }> {
  const best = new Map<string, { limit: number; price: number; currency: string }>();
  for (const r of rows) {
    if (!r.productSizeCode || !Number.isFinite(r.price)) continue;
    const limit = Number.isFinite(r.limit) ? r.limit : 1;
    const prev = best.get(r.productSizeCode);
    if (!prev || limit < prev.limit) {
      best.set(r.productSizeCode, { limit, price: r.price, currency: r.currency });
    }
  }
  return new Map(
    Array.from(best, ([sku, v]) => [sku, { price: v.price, currency: v.currency }])
  );
}
