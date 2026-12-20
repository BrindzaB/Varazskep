import { describe, it, expect } from "vitest";
import { photoProductionInfo } from "@/lib/orders/photoProduction";

const photo = (extra: Record<string, unknown>) => ({ type: "Image", width: 2500, ...extra });

describe("photoProductionInfo", () => {
  it("gives a landscape A3 canvas print's face, wrap and printed size", () => {
    const info = photoProductionInfo("canvas_print", "A3", { front: [], orientation: "landscape" })!;
    expect(info.productLabel).toBe("Vászonkép");
    expect(info.orientationLabel).toBe("Fekvő");
    expect(info.faceCm).toEqual({ width: 42, height: 29.7 });
    expect(info.wrapCm).toBe(3);
    expect(info.printCm.width).toBeCloseTo(48, 9);
    expect(info.printCm.height).toBeCloseTo(35.7, 9);
    expect(info.pieces).toBeNull();
    expect(info.minDpi).toBeNull();
    expect(info.quality).toBeNull();
  });

  it("gives a puzzle's piece count and no wrap", () => {
    const info = photoProductionInfo("puzzle", "A4", { front: [], orientation: "portrait" })!;
    expect(info.pieces).toBe(190);
    expect(info.wrapCm).toBe(0);
    expect(info.printCm).toEqual(info.faceCm);
  });

  it("measures the resolution against the original file, not the display copy", () => {
    // 4000 px original shown from a 2500 px copy, printed 50.8 cm (20 in) wide → 200 DPI.
    const info = photoProductionInfo("canvas_print", "A3", {
      orientation: "portrait",
      front: [photo({ _srcW: 4000, _wCm: 50.8 })],
    })!;
    expect(info.minDpi).toBeCloseTo(200, 9);
    expect(info.quality).toBe("good");
  });

  it("takes the lowest photo and skips motifs and text", () => {
    const info = photoProductionInfo("canvas_print", "A3", {
      orientation: "portrait",
      front: [
        photo({ _srcW: 4000, _wCm: 50.8 }),
        photo({ width: 800, _wCm: 25.4 }), // old design, no _srcW: 80 DPI
        photo({ width: 10, _wCm: 30, _clipartLight: "motif.svg" }),
        { type: "IText", text: "x", _wCm: 30 },
      ],
    })!;
    expect(info.minDpi).toBeCloseTo(80, 9);
    expect(info.quality).toBe("poor");
  });

  it("is null for a non-photo product, a missing orientation or an unknown size", () => {
    expect(photoProductionInfo("mug", "330ml", { front: [], orientation: "portrait" })).toBeNull();
    expect(photoProductionInfo("canvas_print", "A3", { front: [] })).toBeNull();
    expect(photoProductionInfo("canvas_print", "B5", { front: [], orientation: "portrait" })).toBeNull();
    expect(photoProductionInfo(null, "A3", null)).toBeNull();
  });

  it("still describes an order-form size (A0) the shop enters itself", () => {
    const info = photoProductionInfo("canvas_print", "A0", { front: [], orientation: "portrait" });
    expect(info?.faceCm).toEqual({ width: 84.1, height: 118.9 });
  });
});
