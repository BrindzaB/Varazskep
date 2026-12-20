// What production needs to know about an ordered photo product (canvas print, puzzle),
// read from the ordered variant and the saved design: the finished size, the printed size
// with its wrap, the orientation, the piece count and the photo's print resolution.
// Pure — the admin order page shows it.

import {
  ORIENTATION_LABELS,
  getPhotoProduct,
  isOrientation,
  photoTemplate,
} from "@/lib/designer/photoTemplates";
import { photoQualityOf, type PhotoQuality } from "@/lib/designer/photoQuality";

export interface PhotoProductionInfo {
  productLabel: string; // "Vászonkép" / "Puzzle"
  sizeKey: string; // "A3"
  orientationLabel: string; // "Fekvő"
  faceCm: { width: number; height: number }; // finished front face / puzzle board
  printCm: { width: number; height: number }; // printed area (face + wrap)
  wrapCm: number;
  pieces: number | null;
  // The lowest resolution among the customer's photos as printed, and its rating; null
  // when the design has no photo (text or motifs only).
  minDpi: number | null;
  quality: PhotoQuality | null;
}

interface SavedObject {
  type?: unknown;
  width?: unknown;
  _srcW?: unknown;
  _wCm?: unknown;
  _clipartLight?: unknown;
}

export function photoProductionInfo(
  mockupType: string | null | undefined,
  variantSize: string,
  canvasJson: unknown
): PhotoProductionInfo | null {
  const config = getPhotoProduct(mockupType);
  const json = (canvasJson ?? {}) as { front?: unknown; orientation?: unknown };
  if (!config || !isOrientation(json.orientation)) return null;
  const template = photoTemplate(mockupType, variantSize, json.orientation);
  if (!template) return null;

  const dpis = (Array.isArray(json.front) ? json.front : [])
    .map((o) => (o ?? {}) as SavedObject)
    .filter((o) => String(o.type ?? "").toLowerCase() === "image" && !o._clipartLight)
    .map((o) => {
      const sourcePx = typeof o._srcW === "number" ? o._srcW : typeof o.width === "number" ? o.width : 0;
      const printedCm = typeof o._wCm === "number" ? o._wCm : 0;
      return sourcePx > 0 && printedCm > 0 ? sourcePx / (printedCm / 2.54) : 0;
    })
    .filter((dpi) => dpi > 0);
  const minDpi = dpis.length > 0 ? Math.min(...dpis) : null;

  return {
    productLabel: config.label,
    sizeKey: template.sizeKey,
    orientationLabel: ORIENTATION_LABELS[template.orientation],
    faceCm: template.faceCm,
    printCm: template.printAreaCm,
    wrapCm: template.wrapCm,
    pieces: template.pieces,
    minDpi,
    quality: minDpi === null ? null : photoQualityOf(minDpi),
  };
}
