import { describe, it, expect } from "vitest";
import {
  DPI_FAIR,
  DPI_GOOD,
  effectiveDpi,
  formatSizeCm,
  photoQualityOf,
  photoSizeDetail,
} from "@/lib/designer/photoQuality";
import { PHOTO_PRODUCTS, getPhotoSize } from "@/lib/designer/photoTemplates";

describe("effectiveDpi", () => {
  it("is the source pixels over the printed inches", () => {
    // 2540 px printed 25.4 cm (10 in) wide → 254 DPI.
    expect(effectiveDpi(2540, 254, 10)).toBeCloseTo(254, 9);
  });

  it("puts a 12 MP phone photo filling an A3 canvas print (with its wrap) at ~287 DPI", () => {
    // 4032 px across 29.7 cm + 2 × 3 cm wrap = 35.7 cm.
    expect(effectiveDpi(4032, 357, 10)).toBeCloseTo(286.9, 1);
  });

  it("halves when the picture is printed twice as large", () => {
    expect(effectiveDpi(3000, 200, 5)).toBeCloseTo(effectiveDpi(3000, 100, 5) / 2, 9);
  });

  it("returns 0 for missing or broken measures instead of Infinity / NaN", () => {
    expect(effectiveDpi(0, 100, 5)).toBe(0);
    expect(effectiveDpi(3000, 0, 5)).toBe(0);
    expect(effectiveDpi(3000, 100, 0)).toBe(0);
    expect(effectiveDpi(Number.NaN, 100, 5)).toBe(0);
  });
});

describe("photoQualityOf", () => {
  it("draws the lines at 150 and 100 DPI", () => {
    expect(photoQualityOf(DPI_GOOD)).toBe("good");
    expect(photoQualityOf(DPI_GOOD - 0.1)).toBe("fair");
    expect(photoQualityOf(DPI_FAIR)).toBe("fair");
    expect(photoQualityOf(DPI_FAIR - 0.1)).toBe("poor");
    expect(photoQualityOf(0)).toBe("poor");
  });
});

describe("size labels", () => {
  it("uses a decimal comma", () => {
    expect(formatSizeCm({ widthCm: 21, heightCm: 29.7 })).toBe("21 × 29,7 cm");
  });

  it("adds the piece count for a puzzle only", () => {
    expect(photoSizeDetail(getPhotoSize(PHOTO_PRODUCTS.puzzle, "A4")!)).toBe("21 × 29,7 cm · kb. 190 db");
    expect(photoSizeDetail(getPhotoSize(PHOTO_PRODUCTS.canvas_print, "A3")!)).toBe("29,7 × 42 cm");
  });

  it("shows the long side first in landscape", () => {
    expect(photoSizeDetail(getPhotoSize(PHOTO_PRODUCTS.puzzle, "A4")!, "landscape")).toBe(
      "29,7 × 21 cm · kb. 190 db"
    );
  });
});
