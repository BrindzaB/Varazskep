// Copies the Malfini catalogue, purchase prices and stock into our database
// (MalfiniProduct / MalfiniSku), then refreshes the cached storefront pages.
// Run by the daily cron (/api/cron/malfini-sync) and the admin's "Szinkronizálás most".
//
// Measured on 2026-12-08: the unfiltered /api/v4/product call took 72 s for 391 products
// (8.8 MB) and returns 504 under load, while 20 codes per call took ~3.5 s. So the
// products come in batches, a few in parallel. The product codes are discovered from the
// stock and price lists (fast, every SKU starts with its 3-char product code); on that
// day their union covered all 391 catalogue products.

import { revalidateStorefront } from "@/lib/revalidateStorefront";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import {
  buildAvailabilityMap,
  fetchMalfiniAvailabilities,
  fetchMalfiniPrices,
  fetchMalfiniProducts,
  lowestTierPrices,
} from "./client";
import { toProductCard } from "./card";
import type { MalfiniProduct } from "./types";

const BATCH_SIZE = 20;
const PARALLEL_BATCHES = 4;
// A run younger than this that has not finished counts as still running.
const RUN_LOCK_MS = 6 * 60 * 1000;

export interface MalfiniSyncResult {
  ok: boolean;
  skipped?: boolean;
  products: number;
  skus: number;
  failedBatches: number;
  removed: number;
  message: string;
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function fetchBatchWithRetry(codes: string[]): Promise<MalfiniProduct[]> {
  try {
    return await fetchMalfiniProducts(codes);
  } catch (err) {
    console.warn(`[MalfiniSync] batch ${codes[0]}… failed, retrying:`, err);
    return fetchMalfiniProducts(codes);
  }
}

// Runs fn over items with at most `limit` calls in flight; failures are returned, not thrown.
async function mapLimited<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<({ ok: true; value: R } | { ok: false; error: unknown })[]> {
  const results: ({ ok: true; value: R } | { ok: false; error: unknown })[] = [];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { ok: true, value: await fn(items[i]) };
      } catch (error) {
        results[i] = { ok: false, error };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export async function syncMalfiniCatalog(
  trigger: "cron" | "admin"
): Promise<MalfiniSyncResult> {
  const running = await prisma.malfiniSyncRun.findFirst({
    where: { finishedAt: null, startedAt: { gt: new Date(Date.now() - RUN_LOCK_MS) } },
  });
  if (running) {
    return {
      ok: false,
      skipped: true,
      products: 0,
      skus: 0,
      failedBatches: 0,
      removed: 0,
      message: "Már fut egy szinkronizálás.",
    };
  }

  const run = await prisma.malfiniSyncRun.create({ data: { trigger } });
  const finish = async (result: MalfiniSyncResult) => {
    await prisma.malfiniSyncRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        ok: result.ok,
        products: result.products,
        skus: result.skus,
        message: result.message,
      },
    });
    return result;
  };

  try {
    const [availabilities, priceRows] = await Promise.all([
      fetchMalfiniAvailabilities(),
      fetchMalfiniPrices(),
    ]);
    const stock = buildAvailabilityMap(availabilities);
    const costs = lowestTierPrices(priceRows);

    const codes = Array.from(
      new Set(
        [...availabilities, ...priceRows].map((r) => r.productSizeCode.slice(0, 3))
      )
    ).sort();
    if (codes.length === 0) {
      throw new Error("A Malfini készlet- és árlistája üres.");
    }

    const batches = chunk(codes, BATCH_SIZE);
    const results = await mapLimited(batches, PARALLEL_BATCHES, fetchBatchWithRetry);
    const failedBatches = results.filter((r) => !r.ok).length;
    for (const r of results) {
      if (!r.ok) console.error("[MalfiniSync] batch failed twice:", r.error);
    }
    const products = results.flatMap((r) => (r.ok ? r.value : []));
    if (products.length === 0) {
      throw new Error("Egyetlen termékcsomagot sem sikerült letölteni.");
    }

    // Listing order: by product code. Malfini's own catalogue order cannot be rebuilt
    // from batches (each batch keeps it only among its own codes), and the storefront
    // sorts by name or price anyway; this order only breaks ties.
    // Each upsert is atomic on its own; a transaction around ~20 KB rows would only
    // risk the interactive-transaction timeout.
    const now = new Date();
    const upserts = await mapLimited(products, 5, (p) => {
      const row = {
        categoryCode: p.categoryCode,
        genderCode: p.genderCode ?? null,
        position: codes.indexOf(p.code),
        data: p as unknown as Prisma.InputJsonValue,
        card: toProductCard(p) as unknown as Prisma.InputJsonValue,
        syncedAt: now,
      };
      return prisma.malfiniProduct.upsert({
        where: { code: p.code },
        create: { code: p.code, ...row },
        update: row,
      });
    });
    const failedUpsert = upserts.find((r) => !r.ok);
    if (failedUpsert && !failedUpsert.ok) throw failedUpsert.error;

    const skuRows = products.flatMap((p) =>
      p.variants.flatMap((v) =>
        v.nomenclatures.map((n) => {
          const cost = costs.get(n.productSizeCode);
          return {
            productSizeCode: n.productSizeCode,
            productCode: p.code,
            costPrice: cost?.price ?? null,
            costCurrency: cost?.currency ?? null,
            stockQty: stock[n.productSizeCode] ?? null,
            syncedAt: now,
          };
        })
      )
    );
    const fetchedCodes = products.map((p) => p.code);
    // One transaction, so a price lookup never sees a product's SKUs half replaced.
    await prisma.$transaction(
      async (tx) => {
        await tx.malfiniSku.deleteMany({ where: { productCode: { in: fetchedCodes } } });
        for (const data of chunk(skuRows, 2000)) {
          await tx.malfiniSku.createMany({ data });
        }
      },
      { maxWait: 10_000, timeout: 60_000 }
    );

    // Drop products Malfini no longer lists, but only after a complete run: a failed
    // batch must not look like discontinued products.
    let removed = 0;
    if (failedBatches === 0) {
      const gone = await prisma.malfiniProduct.findMany({
        where: { code: { notIn: fetchedCodes } },
        select: { code: true },
      });
      if (gone.length > 0) {
        const goneCodes = gone.map((g) => g.code);
        await prisma.$transaction(
          async (tx) => {
            await tx.malfiniSku.deleteMany({ where: { productCode: { in: goneCodes } } });
            await tx.malfiniProduct.deleteMany({ where: { code: { in: goneCodes } } });
          },
          { maxWait: 10_000, timeout: 30_000 }
        );
        removed = goneCodes.length;
      }
    }

    // Every storefront page shows Malfini data or prices derived from it.
    revalidateStorefront();

    const ok = failedBatches === 0;
    return await finish({
      ok,
      products: products.length,
      skus: skuRows.length,
      failedBatches,
      removed,
      message: ok
        ? `${products.length} termék, ${skuRows.length} méret frissítve.` +
          (removed > 0 ? ` ${removed} megszűnt termék törölve.` : "")
        : `${products.length} termék frissítve, ${failedBatches} csomag letöltése sikertelen; ` +
          "a többi termék az előző adatokkal maradt.",
    });
  } catch (err) {
    console.error("[MalfiniSync] failed:", err);
    return finish({
      ok: false,
      products: 0,
      skus: 0,
      failedBatches: 0,
      removed: 0,
      message: err instanceof Error ? err.message : String(err),
    });
  }
}
