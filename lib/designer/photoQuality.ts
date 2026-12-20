// Print quality of a photo on a photo product (canvas print, puzzle), and the size labels
// the designer shows. Pure, shared by DesignerCanvas (which measures) and the designer
// panel (which shows the badge).
//
// The badge only warns: a low-resolution photo can still be ordered.

import type { Orientation, PhotoSize } from "./photoTemplates";

export type PhotoQuality = "good" | "fair" | "poor";

// Pixels per inch of print. 150 is the usual floor for a sharp print seen from an arm's
// length; below 100 it looks soft or pixelated.
export const DPI_GOOD = 150;
export const DPI_FAIR = 100;

/**
 * Effective resolution of an image printed `displayedPx` canvas px wide, on a print area
 * with `pxPerCm` canvas px per cm, when the image file is `sourcePx` px wide.
 * The scale is uniform, so the width alone decides it.
 */
export function effectiveDpi(sourcePx: number, displayedPx: number, pxPerCm: number): number {
  if (!(sourcePx > 0) || !(displayedPx > 0) || !(pxPerCm > 0)) return 0;
  const printedInches = displayedPx / pxPerCm / 2.54;
  return sourcePx / printedInches;
}

export function photoQualityOf(dpi: number): PhotoQuality {
  if (dpi >= DPI_GOOD) return "good";
  if (dpi >= DPI_FAIR) return "fair";
  return "poor";
}

export const PHOTO_QUALITY_LABELS: Record<PhotoQuality, string> = {
  good: "Jó minőség",
  fair: "Elfogadható minőség",
  poor: "Gyenge minőség",
};

export const PHOTO_QUALITY_HINTS: Record<PhotoQuality, string> = {
  good: "A kép éles lesz ebben a méretben.",
  fair: "Közelről kissé lágy lehet. Nagyobb felbontású kép élesebb lesz.",
  poor: "A kép ebben a méretben homályos vagy pixeles lehet. Válassz kisebb méretet vagy nagyobb felbontású képet.",
};

// "21 × 29,7 cm" — Hungarian decimal comma, width × height.
export function formatSizeCm(size: Pick<PhotoSize, "widthCm" | "heightCm">): string {
  const cm = (n: number) => String(n).replace(".", ",");
  return `${cm(size.widthCm)} × ${cm(size.heightCm)} cm`;
}

// "21 × 29,7 cm · kb. 190 db" — the size line of the size option, width first as the
// product stands: landscape shows the long side first ("29,7 × 21 cm").
export function photoSizeDetail(size: PhotoSize, orientation: Orientation = "portrait"): string {
  const shown =
    orientation === "landscape"
      ? { widthCm: size.heightCm, heightCm: size.widthCm }
      : size;
  const pieces = size.pieces ? ` · kb. ${size.pieces} db` : "";
  return `${formatSizeCm(shown)}${pieces}`;
}
