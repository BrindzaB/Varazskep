// Single entry point for every customer-facing product price.
//
// Before this module the storefront, the designer, the admin and the checkout each
// called buildPriceMap() on Malfini's recommended prices independently, so pricing
// policy lived in five places and could not be changed without a deploy. Everything
// now resolves here, from admin-editable settings.
//
// Local products: Variant.price is the admin-entered gross price — used verbatim.
// Malfini products: net purchase price × markup × VAT, rounded (see compute.ts).

import { prisma } from "@/lib/db";
import {
  findMalfiniProductBySku,
  getMalfiniCostMap,
} from "@/lib/malfini/catalog";
import { getProductDesignConfig } from "@/lib/malfini/categoryConfig";
import { getMockupConfig } from "@/lib/designer/mockupConfig";
import {
  getPhotoProduct,
  isOrientation,
  isShopSize,
  photoTemplate,
} from "@/lib/designer/photoTemplates";
import {
  templateGeometry,
  type PrintArea,
  type PrintSizeCm,
} from "@/lib/designer/templates";
import type { CanvasJson } from "@/lib/services/design";
import {
  computePrintFeeHuf,
  photoDesignProblem,
  PRINT_FEE_OVERSIZE,
  PRINT_FEE_UNRESOLVABLE,
} from "./printFee";
import { makeEurToHufConverter } from "@/lib/malfini/pricing";
import {
  computeGrossPrice,
  profitPerPieceHuf,
  realisedMarkupPct,
} from "./compute";
import {
  getPricingSettings,
  printFeesFromSettings,
  type PricingSettings,
} from "./settings";
import { getPriceOverrideMap } from "./overrides";

// Loads everything the resolution chain needs. The settings come first because the
// exchange rate is an input to the cost map; the overrides are independent.
async function loadInputs(skus: string[]): Promise<{
  settings: PricingSettings;
  costMap: Record<string, number>;
  overrides: Record<string, number>;
}> {
  const settings = await getPricingSettings();
  const [costMap, overrides] = await Promise.all([
    getMalfiniCostMap(skus, makeEurToHufConverter(settings.eurHufRate)),
    getPriceOverrideMap(skus),
  ]);
  return { settings, costMap, overrides };
}

/**
 * The resolution chain for one SKU: a manual override wins, otherwise the árrés rule
 * applies to the purchase cost. Returns null only when neither is available.
 */
function resolveOne(
  sku: string,
  costMap: Record<string, number>,
  overrides: Record<string, number>,
  settings: PricingSettings
): MalfiniPriceDetail | null {
  const rawCost = costMap[sku];
  const costNetHuf =
    typeof rawCost === "number" && rawCost > 0 ? rawCost : null;
  const computedHuf =
    costNetHuf === null ? null : grossFor(costNetHuf, settings);

  const override = overrides[sku];
  const hasOverride = typeof override === "number" && override > 0;

  const grossHuf = hasOverride ? override : computedHuf;
  if (grossHuf === null) return null;

  return {
    grossHuf,
    costNetHuf,
    computedHuf,
    origin: hasOverride ? "override" : "computed",
    markupPct:
      costNetHuf === null
        ? null
        : realisedMarkupPct(grossHuf, costNetHuf, settings.vatPct),
    profitHuf:
      costNetHuf === null
        ? null
        : profitPerPieceHuf(grossHuf, costNetHuf, settings.vatPct),
  };
}

export interface MalfiniPriceDetail {
  grossHuf: number; // customer-facing price
  // Net purchase price from Malfini. Null when Malfini has no price for the SKU but an
  // admin set one by hand — the item is still sellable, the margin just isn't known.
  costNetHuf: number | null;
  // Árrés actually realised: (net selling price − cost) / cost. Differs from the
  // configured árrés because the gross price is snapped to the price grid, and is
  // arbitrary on an override. Null when the cost is unknown.
  markupPct: number | null;
  profitHuf: number | null; // net revenue minus cost, per piece
  // Where grossHuf came from. "override" means an admin set it and the árrés setting
  // does not apply; the admin UI shows the computed price alongside for comparison.
  origin: "override" | "computed";
  // The price the árrés rule would produce, so an override can be compared and reverted.
  computedHuf: number | null;
}

/**
 * Malfini SKU → gross selling price, for the given SKUs.
 *
 * A SKU that resolves to neither an override nor a cost is omitted rather than
 * defaulted: callers already treat a missing entry as "price unavailable", and
 * inventing a price is how a product ends up sold below cost. (Measured 2026-08-31:
 * all 11 141 sellable SKUs in the designer categories have a purchase price.)
 */
export async function getMalfiniPriceMap(
  skus: string[]
): Promise<Record<string, number>> {
  const details = await getMalfiniPriceDetails(skus);
  return Object.fromEntries(
    Object.entries(details).map(([sku, d]) => [sku, d.grossHuf])
  );
}

// Same resolution, with the inputs the admin needs to judge whether a price is sane.
export async function getMalfiniPriceDetails(
  skus: string[]
): Promise<Record<string, MalfiniPriceDetail>> {
  if (skus.length === 0) return {};
  const unique = Array.from(new Set(skus));
  const { settings, costMap, overrides } = await loadInputs(unique);

  const out: Record<string, MalfiniPriceDetail> = {};
  for (const sku of unique) {
    const detail = resolveOne(sku, costMap, overrides, settings);
    if (detail) out[sku] = detail;
  }
  return out;
}

function grossFor(costNetHuf: number, settings: PricingSettings): number {
  return computeGrossPrice(costNetHuf, {
    markupPct: settings.malfiniMarkupPct,
    vatPct: settings.vatPct,
    endings: settings.priceEndings,
  });
}

/**
 * Authoritative sale data for one local variant, straight from the DB (never from the
 * request). Lives here so the checkout resolves both product sources through one module.
 * - `priceHuf`: the admin-entered gross price, used verbatim (no markup on local products).
 * - `sellable`: false for an order-form-only product, and for a photo product size that
 *   is sold through the order form only (canvas A1/A0, puzzle A3+) or missing from its
 *   template. An old cart or a crafted
 *   request must not be able to pay for one online.
 * - `requiresDesign`: photo products are sold "with your picture"; a blank canvas or
 *   puzzle is not a product.
 * Null when the variant does not exist.
 */
export async function resolveLocalVariantSale(variantId: string): Promise<{
  priceHuf: number;
  sellable: boolean;
  requiresDesign: boolean;
} | null> {
  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    select: {
      price: true,
      size: true,
      product: { select: { mockupType: true, orderFormOnly: true } },
    },
  });
  if (!variant) return null;
  const mockupType = variant.product.mockupType;
  return {
    priceHuf: variant.price,
    sellable: !variant.product.orderFormOnly && isShopSize(mockupType, variant.size),
    requiresDesign: getPhotoProduct(mockupType) !== null,
  };
}

// ── Print fee ────────────────────────────────────────────────────────────────

/** Identifies the product a designed cart item belongs to, for the print area lookup. */
export type PrintFeeRef =
  | { source: "local"; variantId: string; designId: string }
  | { source: "malfini"; productSizeCode: string; designId: string };

/**
 * Authoritative print fee for one designed cart item, in gross HUF.
 *
 * Resolves the print area from server-held config — the local product's `mockupType`
 * via the DB, or the Malfini product found by scanning the catalog for the SKU. The
 * `productCode` a client sends is deliberately ignored: it is a separate field from
 * the SKU, so trusting it would let a request pair an expensive garment with a mug's
 * (much smaller) print area and land every object in the cheap tier.
 *
 * Returns null when the item cannot be priced — no design row, no designer template,
 * unreadable geometry, or an object larger than A3. Callers must reject the checkout
 * rather than charge 0.
 */
export async function resolvePrintFeeHuf(
  ref: PrintFeeRef
): Promise<number | null> {
  const design = await prisma.design.findUnique({
    where: { id: ref.designId },
    select: { canvasJson: true },
  });
  if (!design?.canvasJson) {
    console.error(`[pricing] print fee: design ${ref.designId} not found`);
    return null;
  }

  const canvasJson = design.canvasJson as unknown as CanvasJson;
  const area = await resolvePrintArea(ref, canvasJson);
  if (!area) {
    console.error(
      `[pricing] print fee: no designer template for ${JSON.stringify(ref)}`
    );
    return null;
  }

  // Photo products: the printing is in the variant price. Charge nothing, but only for a
  // design that was really made for this size and orientation.
  if (area.printFee === "included") {
    const problem = photoDesignProblem(canvasJson, area.printArea, area.printAreaCm);
    if (problem) {
      console.error(`[pricing] photo design ${ref.designId} rejected: ${problem}`);
      return null;
    }
    return 0;
  }

  const settings = await getPricingSettings();

  try {
    return computePrintFeeHuf(
      canvasJson,
      area.printArea,
      area.printAreaCm,
      printFeesFromSettings(settings)
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message === PRINT_FEE_UNRESOLVABLE) {
      console.error(
        `[pricing] print fee: unreadable object geometry in design ${ref.designId}`
      );
      return null;
    }
    if (message === PRINT_FEE_OVERSIZE) {
      console.error(
        `[pricing] print fee: object larger than A3 in design ${ref.designId}`
      );
      return null;
    }
    throw err;
  }
}

interface ResolvedPrintArea {
  printArea: PrintArea;
  printAreaCm: PrintSizeCm;
  // "included": a photo product — no per-object fee, design checked instead.
  printFee: "per-object" | "included";
}

/**
 * The print area of a design's product, from server-held config (the same resolution the
 * checkout prices with). Exported for the production SVG export, which needs its real size.
 */
export async function resolvePrintArea(
  ref: PrintFeeRef,
  canvasJson: CanvasJson
): Promise<ResolvedPrintArea | null> {
  if (ref.source === "local") {
    const variant = await prisma.variant.findUnique({
      where: { id: ref.variantId },
      select: { size: true, product: { select: { mockupType: true } } },
    });
    if (!variant) return null;
    const mockupType = variant.product.mockupType;

    // Photo product: the area comes from the variant's size (server-held) and the
    // design's orientation. The orientation is the customer's own choice and does not
    // change the price, so reading it from the design is safe — photoDesignProblem()
    // then checks the design was laid out for exactly this area.
    if (getPhotoProduct(mockupType)) {
      if (!isShopSize(mockupType, variant.size)) return null;
      if (!isOrientation(canvasJson.orientation)) return null;
      const template = photoTemplate(mockupType, variant.size, canvasJson.orientation);
      return template
        ? { ...templateGeometry(template), printFee: "included" }
        : null;
    }

    const config = getMockupConfig(mockupType);
    return config ? { ...templateGeometry(config), printFee: "per-object" } : null;
  }

  const product = await findMalfiniProductBySku(ref.productSizeCode);
  if (!product) return null;
  const config = getProductDesignConfig(product);
  return config ? { ...templateGeometry(config), printFee: "per-object" } : null;
}
