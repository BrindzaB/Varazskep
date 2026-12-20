// Photo products: canvas prints (vászonkép) and puzzles.
//
// Unlike a mug or a pillow, these have no single print area: the customer picks a size
// (a Variant.size such as "A3") and an orientation, and both decide the area. So a photo
// product is described here by its size list, and photoTemplate() turns one size +
// orientation into an ordinary PrintTemplate. templateGeometry() then works on it
// unchanged, which keeps the designer (client) and the checkout (server) on the same
// numbers, as for every other template.
//
// The printing is included in the variant price: no per-object print fee and no A3 cap
// (see printFee: "included"). The pricing and the designer read that flag in later steps.
//
// There are no product photos yet, so the mockup under the canvas is drawn here as an SVG
// from the real size. It is a data URL, so the canvas stays CORS-clean and exportable.
//
// Pure module (no React, no DB) — safe on the server, the client and in tests.

import { CANVAS_HEIGHT, type PrintTemplate } from "./templates";

export type Orientation = "portrait" | "landscape";

export const ORIENTATIONS: readonly Orientation[] = ["portrait", "landscape"];

export const ORIENTATION_LABELS: Record<Orientation, string> = {
  portrait: "Álló",
  landscape: "Fekvő",
};

export function isOrientation(value: unknown): value is Orientation {
  return value === "portrait" || value === "landscape";
}

// Where a size can be bought. "orderForm" sizes exist as variants so the order form
// (megrendelő lap) offers them, but the webshop — product page, designer, checkout —
// never sells them: they are made and shipped by personal arrangement.
export type PhotoSizeChannel = "shop" | "orderForm";

export interface PhotoSize {
  // Equals Variant.size, exactly. A variant whose size is not listed here has no
  // geometry, so it can be neither designed nor bought in the webshop.
  key: string;
  // Finished product in portrait orientation (width ≤ height), in centimetres.
  // For a canvas print this is the visible front face, without the wrap.
  widthCm: number;
  heightCm: number;
  // Puzzles: the advertised number of pieces ("kb. 190 db").
  pieces?: number;
  channel: PhotoSizeChannel;
}

export interface PhotoProductConfig {
  // Admin designer-template dropdown label.
  label: string;
  kind: "canvas" | "puzzle";
  // Smallest first; this is also the order sizes are shown in.
  sizes: readonly PhotoSize[];
  // Canvas prints: the printed band around the front face that folds over the frame's
  // sides and back. It is part of the print area.
  wrapCm: number;
  // Margin inside the print area where important content should not go (puzzle cut
  // tolerance). A guide only — nothing is clamped to it.
  safeCm: number;
  // Guide drawn over the design in the designer, never printed.
  overlay: "puzzle" | null;
  printFee: "included";
}

// ISO A sizes in cm (portrait).
const A6 = { widthCm: 10.5, heightCm: 14.8 };
const A4 = { widthCm: 21, heightCm: 29.7 };
const A3 = { widthCm: 29.7, heightCm: 42 };
const A2 = { widthCm: 42, heightCm: 59.4 };
const A1 = { widthCm: 59.4, heightCm: 84.1 };
const A0 = { widthCm: 84.1, heightCm: 118.9 };

export const PHOTO_PRODUCTS: Record<string, PhotoProductConfig> = {
  canvas_print: {
    label: "Vászonkép",
    kind: "canvas",
    sizes: [
      { key: "A4", ...A4, channel: "shop" },
      { key: "A3", ...A3, channel: "shop" },
      { key: "A2", ...A2, channel: "shop" },
      // Too large to ship as a normal parcel: order form only (decided 2026-12-19).
      { key: "A1", ...A1, channel: "orderForm" },
      { key: "A0", ...A0, channel: "orderForm" },
    ],
    // Agreed with the shop 2026-12-19; may be adjusted once the frames are measured.
    wrapCm: 3,
    safeCm: 0,
    overlay: null,
    printFee: "included",
  },
  puzzle: {
    label: "Puzzle",
    kind: "puzzle",
    // The price list says "kb. A6 / A4 / A3": ISO A sizes until the shop gives the exact
    // blank sizes.
    sizes: [
      { key: "A6", ...A6, pieces: 24, channel: "shop" },
      { key: "A4", ...A4, pieces: 190, channel: "shop" },
      { key: "A3", ...A3, pieces: 380, channel: "shop" },
      // "A3+" (Super A3). Order form only (decided 2026-12-19).
      { key: "A3+", widthCm: 32.9, heightCm: 48.3, pieces: 500, channel: "orderForm" },
    ],
    wrapCm: 0,
    // No safe-margin guide for now (decided 2026-12-20): the printer works from the
    // customer's preview in the admin. Set a value in cm to show the guide again.
    safeCm: 0,
    overlay: "puzzle",
    printFee: "included",
  },
};

// ── Lookups ───────────────────────────────────────────────────────────────────

/** The photo product config for a mockupType, or null if it is not a photo product. */
export function getPhotoProduct(mockupType: string | null | undefined): PhotoProductConfig | null {
  if (mockupType && Object.prototype.hasOwnProperty.call(PHOTO_PRODUCTS, mockupType)) {
    return PHOTO_PRODUCTS[mockupType];
  }
  return null;
}

export function isPhotoProduct(mockupType: string | null | undefined): boolean {
  return getPhotoProduct(mockupType) !== null;
}

export function getPhotoSize(
  config: PhotoProductConfig,
  sizeKey: string
): PhotoSize | null {
  return config.sizes.find((s) => s.key === sizeKey) ?? null;
}

/**
 * Whether a variant size can be sold through the webshop (product page, designer,
 * checkout). Non-photo products are not restricted here. A photo product size that is
 * missing from its template, or marked order-form-only, is not sellable.
 */
export function isShopSize(mockupType: string | null | undefined, sizeKey: string): boolean {
  const config = getPhotoProduct(mockupType);
  if (!config) return true;
  return getPhotoSize(config, sizeKey)?.channel === "shop";
}

// ── Geometry ──────────────────────────────────────────────────────────────────

// Longest side of the generated mockup, in mockup pixels. Arbitrary — templateGeometry()
// scales the mockup to the canvas — but large enough to keep the SVG crisp.
const MOCKUP_LONG_SIDE_PX = 1000;

// Empty border around the print area on the mockup, as a share of the long side: room for
// the shadow and, in the preview, the canvas frame's side.
const MOCKUP_MARGIN_RATIO = 0.04;

// Canvas height (CSS px) per orientation. The width is CANVAS_WIDTH (500) for both.
// Portrait uses the standard 600; landscape is shorter, like the mug wrap, so a landscape
// product fills the width instead of floating in a tall empty canvas.
export const PHOTO_CANVAS_HEIGHT: Record<Orientation, number> = {
  portrait: CANVAS_HEIGHT,
  landscape: 420,
};

export interface PhotoTemplate extends PrintTemplate {
  mockupPxPerCm: number;
  mockupType: string;
  kind: PhotoProductConfig["kind"];
  sizeKey: string;
  orientation: Orientation;
  // The finished product as oriented: canvas front face / puzzle board.
  faceCm: { width: number; height: number };
  wrapCm: number;
  safeCm: number;
  overlay: PhotoProductConfig["overlay"];
  pieces: number | null;
  printFee: "included";
}

/**
 * The print template for one size of a photo product in one orientation, or null when the
 * mockupType is not a photo product or the size is not in its list.
 *
 * Print area = face + wrap on every side, so the wrap is printed (and the cover image
 * extends into it). The mockup is the print area plus a small margin, drawn at a single
 * px-per-cm scale, so designs keep their proportions in cm.
 */
export function photoTemplate(
  mockupType: string | null | undefined,
  sizeKey: string,
  orientation: Orientation
): PhotoTemplate | null {
  const config = getPhotoProduct(mockupType);
  if (!config || !mockupType) return null;
  const size = getPhotoSize(config, sizeKey);
  if (!size) return null;

  const landscape = orientation === "landscape";
  const faceCm = {
    width: landscape ? size.heightCm : size.widthCm,
    height: landscape ? size.widthCm : size.heightCm,
  };
  const printAreaCm = {
    width: faceCm.width + 2 * config.wrapCm,
    height: faceCm.height + 2 * config.wrapCm,
  };

  const marginPx = MOCKUP_LONG_SIDE_PX * MOCKUP_MARGIN_RATIO;
  const longCm = Math.max(printAreaCm.width, printAreaCm.height);
  const pxPerCm = (MOCKUP_LONG_SIDE_PX - 2 * marginPx) / longCm;
  const mockupSize = {
    width: printAreaCm.width * pxPerCm + 2 * marginPx,
    height: printAreaCm.height * pxPerCm + 2 * marginPx,
  };

  return {
    mockupSize,
    mockupPxPerCm: pxPerCm,
    printAreaCm,
    printCenterPx: { x: mockupSize.width / 2, y: mockupSize.height / 2 },
    hasSides: false,
    canvasHeight: PHOTO_CANVAS_HEIGHT[orientation],
    mockupType,
    kind: config.kind,
    sizeKey,
    orientation,
    faceCm,
    wrapCm: config.wrapCm,
    safeCm: config.safeCm,
    overlay: config.overlay,
    pieces: size.pieces ?? null,
    printFee: config.printFee,
  };
}

/**
 * Columns × rows of a puzzle with about `pieces` pieces on a width × height board, with
 * pieces as close to square as possible: cols = round(√(n · w / h)), rows = round(n / cols).
 * The result is within a few pieces of the advertised count (A4, 190 → 12 × 16 = 192).
 */
export function puzzleGrid(
  pieces: number,
  widthCm: number,
  heightCm: number
): { cols: number; rows: number } {
  const cols = Math.max(1, Math.round(Math.sqrt((pieces * widthCm) / heightCm)));
  const rows = Math.max(1, Math.round(pieces / cols));
  return { cols, rows };
}

// ── Generated mockup ──────────────────────────────────────────────────────────

/**
 * The mockup under the designer canvas, drawn from the template: a white print surface
 * with a soft shadow (a puzzle board gets slightly rounded corners). Guides (wrap band,
 * safe margin, puzzle lines) are drawn over the design by the designer, not here, because
 * they must sit above the customer's image.
 */
export function buildPhotoMockupSvg(template: PhotoTemplate): string {
  const { width: w, height: h } = template.mockupSize;
  const px = template.mockupPxPerCm;
  const aw = template.printAreaCm.width * px;
  const ah = template.printAreaCm.height * px;
  const x = template.printCenterPx.x - aw / 2;
  const y = template.printCenterPx.y - ah / 2;
  const radius = template.kind === "puzzle" ? Math.min(aw, ah) * 0.012 : 0;
  const f = (n: number) => n.toFixed(2);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}">` +
    `<defs><filter id="s" x="-10%" y="-10%" width="120%" height="120%">` +
    `<feDropShadow dx="0" dy="${f(h * 0.006)}" stdDeviation="${f(h * 0.01)}" flood-color="#000" flood-opacity="0.18"/>` +
    `</filter></defs>` +
    `<rect x="${f(x)}" y="${f(y)}" width="${f(aw)}" height="${f(ah)}" rx="${f(radius)}" fill="#ffffff" filter="url(#s)"/>` +
    `</svg>`
  );
}

export function photoMockupDataUrl(template: PhotoTemplate): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildPhotoMockupSvg(template))}`;
}

/**
 * The sizes an admin may give a photo product's variants, for the variant editor: key and
 * a label with the size, pieces and channel ("A1 – 59,4 × 84,1 cm (csak megrendelő lap)").
 * Null for a product that is not a photo product (its sizes are free text).
 */
export function photoSizeOptions(
  mockupType: string | null | undefined
): { key: string; label: string }[] | null {
  const config = getPhotoProduct(mockupType);
  if (!config) return null;
  const cm = (n: number) => String(n).replace(".", ",");
  return config.sizes.map((s) => ({
    key: s.key,
    label:
      `${s.key} – ${cm(s.widthCm)} × ${cm(s.heightCm)} cm` +
      (s.pieces ? `, kb. ${s.pieces} db` : "") +
      (s.channel === "orderForm" ? " (csak megrendelő lap)" : ""),
  }));
}

/**
 * Hungarian error for a variant size a photo product does not have (the designer, the
 * checkout and the production file all look the size up in the template); null when the
 * size is fine or the product is not a photo product.
 */
export function photoVariantSizeProblem(
  mockupType: string | null | undefined,
  size: string
): string | null {
  const options = photoSizeOptions(mockupType);
  if (!options || options.some((o) => o.key === size)) return null;
  return `Ennél a terméknél a méret csak ez lehet: ${options.map((o) => o.key).join(", ")}.`;
}
