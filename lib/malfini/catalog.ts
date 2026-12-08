// Malfini catalogue reads, from our database copy (MalfiniProduct / MalfiniSku), which
// lib/malfini/sync.ts refreshes daily. Server-side only.
//
// Every function reads only what its page needs: a listing reads the small `card`
// column, a product page one full row. Database errors are thrown, not swallowed:
// an empty result would look like "product does not exist" and hide the fault.

import { cache } from "react";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { costToHuf, getLiveAvailabilities } from "./client";
import {
  getProductDesignConfig,
  malfiniCategoryKey,
  soldMalfiniFilter,
} from "./categoryConfig";
import { isStorefrontCard, type MalfiniProductCard } from "./card";
import type { MalfiniAvailability, MalfiniProduct } from "./types";

// The JSON columns hold exactly what sync.ts wrote: a MalfiniProduct (`data`) and
// toProductCard()'s output (`card`).
const asProduct = (v: Prisma.JsonValue) => v as unknown as MalfiniProduct;
const asCard = (v: Prisma.JsonValue) => v as unknown as MalfiniProductCard;

function soldWhere(): Prisma.MalfiniProductWhereInput {
  const { categoryCodes, codes } = soldMalfiniFilter();
  return {
    OR: [{ categoryCode: { in: categoryCodes } }, { code: { in: codes } }],
  };
}

function inInputOrder<T>(codes: string[], items: T[], codeOf: (t: T) => string): T[] {
  const byCode = new Map(items.map((t) => [codeOf(t), t]));
  return codes.flatMap((c) => {
    const t = byCode.get(c);
    return t ? [t] : [];
  });
}

// ── Visibility ───────────────────────────────────────────────────────────────
// The admin switches each sold product on or off (ShownMalfiniProduct). A hidden product
// is not listed, its page is a 404, the designer refuses it and checkout rejects it. The
// admin pages and order history still read it (getProduct).

/** Codes of the products the admin switched on. Deduped per request. */
export const getShownCodes = cache(async (): Promise<Set<string>> => {
  const rows = await prisma.shownMalfiniProduct.findMany({ select: { productCode: true } });
  return new Set(rows.map((r) => r.productCode));
});

/**
 * Switches products on or off on the storefront. Hiding also takes them off the
 * designer's featured list and the popular row, which may only name shown products.
 */
export async function setProductsShown(codes: string[], shown: boolean): Promise<void> {
  if (codes.length === 0) return;
  if (shown) {
    await prisma.shownMalfiniProduct.createMany({
      data: codes.map((productCode) => ({ productCode })),
      skipDuplicates: true,
    });
    return;
  }
  await prisma.$transaction([
    prisma.shownMalfiniProduct.deleteMany({ where: { productCode: { in: codes } } }),
    prisma.featuredMalfiniProduct.deleteMany({ where: { productCode: { in: codes } } }),
    prisma.popularProduct.deleteMany({
      where: { key: { in: codes.map((c) => `malfini:${c}`) } },
    }),
  ]);
}

/** Which of the given codes are sold products (designer config) the admin switched on. */
export async function filterShownCodes(codes: string[]): Promise<Set<string>> {
  if (codes.length === 0) return new Set();
  const [rows, shown] = await Promise.all([
    prisma.malfiniProduct.findMany({
      where: { code: { in: codes } },
      select: { code: true, categoryCode: true },
    }),
    getShownCodes(),
  ]);
  return new Set(
    rows
      .filter((r) => shown.has(r.code) && getProductDesignConfig(r) !== null)
      .map((r) => r.code)
  );
}

/** Which of the given SKUs belong to a product that can be ordered (sold and shown). */
export async function filterOrderableSkus(skus: string[]): Promise<Set<string>> {
  if (skus.length === 0) return new Set();
  const rows = await prisma.malfiniSku.findMany({
    where: { productSizeCode: { in: Array.from(new Set(skus)) } },
    select: { productSizeCode: true, productCode: true },
  });
  const orderable = await filterShownCodes(Array.from(new Set(rows.map((r) => r.productCode))));
  return new Set(
    rows.filter((r) => orderable.has(r.productCode)).map((r) => r.productSizeCode)
  );
}

// ── Products ─────────────────────────────────────────────────────────────────

/**
 * One full product, shown or hidden, or null if Malfini has no such product. For the
 * admin, pricing and shipping; customer pages use getShownProduct. Deduped per request.
 */
export const getProduct = cache(
  async (code: string): Promise<MalfiniProduct | null> => {
    const row = await prisma.malfiniProduct.findUnique({
      where: { code },
      select: { data: true },
    });
    return row ? asProduct(row.data) : null;
  }
);

/**
 * One product a customer may see: sold (designer config) and switched on by the admin.
 * Null otherwise, which customer pages turn into a 404. Deduped per request.
 */
export const getShownProduct = cache(
  async (code: string): Promise<MalfiniProduct | null> => {
    const [product, shown] = await Promise.all([getProduct(code), getShownCodes()]);
    if (!product || !shown.has(code) || getProductDesignConfig(product) === null) {
      return null;
    }
    return product;
  }
);

/** Shown products for the given codes, in the given order; others are skipped. */
export async function getShownProductsByCodes(codes: string[]): Promise<MalfiniProduct[]> {
  if (codes.length === 0) return [];
  const shownCodes = await filterShownCodes(codes);
  const wanted = codes.filter((c) => shownCodes.has(c));
  if (wanted.length === 0) return [];
  const rows = await prisma.malfiniProduct.findMany({
    where: { code: { in: wanted } },
    select: { data: true },
  });
  return inInputOrder(wanted, rows.map((r) => asProduct(r.data)), (p) => p.code);
}

/**
 * Cards of every sold product (designer config), shown or hidden, photographed or not,
 * in catalogue order. For the admin catalogue page.
 */
export async function getSoldCards(): Promise<MalfiniProductCard[]> {
  const rows = await prisma.malfiniProduct.findMany({
    where: soldWhere(),
    orderBy: { position: "asc" },
    select: { card: true },
  });
  return rows
    .map((r) => asCard(r.card))
    .filter((c) => getProductDesignConfig(c) !== null);
}

/** Cards of every product listed on the storefront (shown, photographed), catalogue order. */
export async function getStorefrontCards(): Promise<MalfiniProductCard[]> {
  const shown = await getShownCodes();
  if (shown.size === 0) return [];
  const rows = await prisma.malfiniProduct.findMany({
    where: { AND: [soldWhere(), { code: { in: Array.from(shown) } }] },
    orderBy: { position: "asc" },
    select: { card: true },
  });
  return rows
    .map((r) => asCard(r.card))
    .filter((c) => getProductDesignConfig(c) !== null && isStorefrontCard(c));
}

/** Storefront cards for the given codes, in the given order; hidden or unsold are skipped. */
export async function getStorefrontCardsByCodes(
  codes: string[]
): Promise<MalfiniProductCard[]> {
  if (codes.length === 0) return [];
  const shown = await getShownCodes();
  const wanted = codes.filter((c) => shown.has(c));
  if (wanted.length === 0) return [];
  const rows = await prisma.malfiniProduct.findMany({
    where: { code: { in: wanted } },
    select: { card: true },
  });
  return inInputOrder(
    wanted,
    rows.map((r) => asCard(r.card)).filter(isStorefrontCard),
    (c) => c.code
  );
}

/**
 * "Ehhez hasonlók": other storefront products of the same storefront category. Ranked:
 * same gender first, then the admin's popular list, then catalogue order. Ranks on the
 * code and gender columns and reads the cards of the top few only.
 */
export async function getSimilarCards(
  product: MalfiniProduct,
  popularKeys: string[],
  limit: number
): Promise<MalfiniProductCard[]> {
  const config = getProductDesignConfig(product);
  if (!config) return [];
  const shown = await getShownCodes();
  const candidates = await prisma.malfiniProduct.findMany({
    where: {
      AND: [
        soldWhere(),
        { code: { in: Array.from(shown) } },
        { code: { not: product.code } },
      ],
    },
    orderBy: { position: "asc" },
    select: { code: true, categoryCode: true, genderCode: true },
  });
  const category = malfiniCategoryKey(product);
  const popular = new Set(popularKeys);
  const ranked = candidates
    .filter((c) => malfiniCategoryKey(c) === category)
    .map((c, index) => ({
      code: c.code,
      index,
      score:
        (product.genderCode && c.genderCode === product.genderCode ? 2 : 0) +
        (popular.has(`malfini:${c.code}`) ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.code);
  // Read a few spares: a candidate without a front photo is not a storefront product.
  const cards = await getStorefrontCardsByCodes(ranked.slice(0, limit * 2));
  return cards.slice(0, limit);
}

// Every sellable SKU of a product: the input pricing callers need.
export function malfiniProductSkus(product: MalfiniProduct): string[] {
  return product.variants.flatMap((v) => v.nomenclatures.map((n) => n.productSizeCode));
}

/**
 * The product that owns a 7-char SKU. Prefer this over a `productCode` sent with the SKU:
 * the two are separate fields in the cart payload, so trusting the code would let a
 * tampered request pair an expensive SKU with another product's designer config.
 */
export async function findMalfiniProductBySku(
  productSizeCode: string
): Promise<MalfiniProduct | null> {
  const sku = await prisma.malfiniSku.findUnique({
    where: { productSizeCode },
    select: { productCode: true },
  });
  if (!sku) return null;
  const product = await getProduct(sku.productCode);
  const owns = product?.variants.some((v) =>
    v.nomenclatures.some((n) => n.productSizeCode === productSizeCode)
  );
  return owns ? product : null;
}

// Per-piece GROSS weight in kg of a SKU (netWeight if gross is absent), or null.
// Used to source Kvikk parcel weights for clothing.
export async function getNomenclatureGrossWeightKg(
  productCode: string,
  productSizeCode: string
): Promise<number | null> {
  const product = await getProduct(productCode);
  if (!product) return null;
  for (const variant of product.variants) {
    const n = variant.nomenclatures.find((x) => x.productSizeCode === productSizeCode);
    if (n) return n.grossWeight ?? n.netWeight ?? null;
  }
  return null;
}

/** { productSizeCode → net purchase price in HUF } for the given SKUs. */
export async function getMalfiniCostMap(
  skus: string[],
  convertEurToHuf: (eur: number) => number
): Promise<Record<string, number>> {
  if (skus.length === 0) return {};
  const rows = await prisma.malfiniSku.findMany({
    where: { productSizeCode: { in: Array.from(new Set(skus)) } },
    select: { productSizeCode: true, costPrice: true, costCurrency: true },
  });
  const map: Record<string, number> = {};
  for (const r of rows) {
    if (r.costPrice === null) continue;
    map[r.productSizeCode] = costToHuf(r.costPrice, r.costCurrency, convertEurToHuf);
  }
  return map;
}

/**
 * Stock for the given products: live from Malfini (cached 5 minutes), or, if Malfini
 * does not answer, the quantities of the last sync.
 */
export async function getAvailabilities(
  productCodes: string[]
): Promise<MalfiniAvailability[]> {
  if (productCodes.length === 0) return [];
  try {
    return await getLiveAvailabilities(productCodes);
  } catch (err) {
    console.error("[Malfini] live stock failed, using synced stock:", err);
    const rows = await prisma.malfiniSku.findMany({
      where: { productCode: { in: productCodes }, stockQty: { not: null } },
      select: { productSizeCode: true, stockQty: true, syncedAt: true },
    });
    return rows.map((r) => ({
      productSizeCode: r.productSizeCode,
      quantity: r.stockQty ?? 0,
      date: r.syncedAt.toISOString(),
    }));
  }
}

/** The latest sync runs, newest first, for the admin status line. */
export async function getRecentSyncRuns(take = 5) {
  return prisma.malfiniSyncRun.findMany({ orderBy: { startedAt: "desc" }, take });
}
