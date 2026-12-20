import { describe, it, expect } from "vitest";
import {
  CANVAS_WIDTH,
  mockupPlacement,
  templateGeometry,
} from "@/lib/designer/templates";
import {
  ORIENTATIONS,
  PHOTO_PRODUCTS,
  buildPhotoMockupSvg,
  getPhotoProduct,
  isShopSize,
  photoMockupDataUrl,
  photoTemplate,
  puzzleGrid,
} from "@/lib/designer/photoTemplates";
import { MOCKUP_CONFIG, getMockupConfig, getMockupLabel } from "@/lib/designer/mockupConfig";
import { sortLocalSizes } from "@/lib/shop/localSizes";

const rel = (a: number, b: number) => Math.abs(a - b) / b;

describe("photo product configs", () => {
  for (const [key, config] of Object.entries(PHOTO_PRODUCTS)) {
    describe(key, () => {
      it("lists sizes in portrait, smallest first, with unique keys", () => {
        const keys = config.sizes.map((s) => s.key);
        expect(new Set(keys).size).toBe(keys.length);
        for (const s of config.sizes) expect(s.widthCm).toBeLessThanOrEqual(s.heightCm);
        const areas = config.sizes.map((s) => s.widthCm * s.heightCm);
        expect([...areas].sort((a, b) => a - b)).toEqual(areas);
      });

      it("is not a fixed template", () => {
        // A fixed-template caller must never pick a photo product up by mistake.
        expect(key in MOCKUP_CONFIG).toBe(false);
        expect(getMockupConfig(key)).toBeNull();
        expect(getMockupLabel(key)).toBe(config.label);
      });
    });
  }

  it("gives puzzles a piece count on every size", () => {
    for (const s of PHOTO_PRODUCTS.puzzle.sizes) expect(s.pieces).toBeGreaterThan(0);
  });
});

describe("webshop sizes (decided 2026-12-19)", () => {
  it("sells canvas A4–A2 and puzzle A6–A3 in the webshop", () => {
    const shop = (t: string) =>
      PHOTO_PRODUCTS[t].sizes.filter((s) => isShopSize(t, s.key)).map((s) => s.key);
    expect(shop("canvas_print")).toEqual(["A4", "A3", "A2"]);
    expect(shop("puzzle")).toEqual(["A6", "A4", "A3"]);
  });

  it("keeps canvas A1/A0 and puzzle A3+ for the order form only", () => {
    expect(isShopSize("canvas_print", "A1")).toBe(false);
    expect(isShopSize("canvas_print", "A0")).toBe(false);
    expect(isShopSize("puzzle", "A3+")).toBe(false);
  });

  it("refuses a size the template does not know (an admin typo)", () => {
    expect(isShopSize("canvas_print", "A4-es")).toBe(false);
    expect(photoTemplate("canvas_print", "A4-es", "portrait")).toBeNull();
  });

  it("does not restrict non-photo products", () => {
    expect(isShopSize("basic_mug", "330ml")).toBe(true);
    expect(isShopSize(null, "M")).toBe(true);
  });

  it("rejects unknown and prototype keys as photo products", () => {
    expect(getPhotoProduct("toString")).toBeNull();
    expect(getPhotoProduct(null)).toBeNull();
    expect(photoTemplate("basic_mug", "A4", "portrait")).toBeNull();
  });
});

describe("photoTemplate geometry", () => {
  for (const [key, config] of Object.entries(PHOTO_PRODUCTS)) {
    for (const size of config.sizes) {
      for (const orientation of ORIENTATIONS) {
        describe(`${key} ${size.key} ${orientation}`, () => {
          const t = photoTemplate(key, size.key, orientation)!;
          const g = templateGeometry(t);

          it("orients the face and adds the wrap on every side", () => {
            const long = Math.max(size.widthCm, size.heightCm);
            const short = Math.min(size.widthCm, size.heightCm);
            expect(t.faceCm).toEqual(
              orientation === "portrait"
                ? { width: short, height: long }
                : { width: long, height: short }
            );
            expect(g.printAreaCm.width).toBeCloseTo(t.faceCm.width + 2 * config.wrapCm, 9);
            expect(g.printAreaCm.height).toBeCloseTo(t.faceCm.height + 2 * config.wrapCm, 9);
          });

          it("keeps designs undistorted: the canvas area has the cm aspect ratio", () => {
            const cmRatio = g.printAreaCm.width / g.printAreaCm.height;
            const pxRatio = g.printArea.width / g.printArea.height;
            expect(rel(pxRatio, cmRatio)).toBeLessThan(1e-9);
          });

          it("lies on the mockup and fills most of the canvas", () => {
            const { scale, left, top } = mockupPlacement(t.mockupSize, {
              width: CANVAS_WIDTH,
              height: g.canvasHeight,
            });
            const pa = g.printArea;
            expect(pa.centerX - pa.width / 2).toBeGreaterThanOrEqual(left);
            expect(pa.centerX + pa.width / 2).toBeLessThanOrEqual(left + t.mockupSize.width * scale + 1e-9);
            expect(pa.centerY - pa.height / 2).toBeGreaterThanOrEqual(top);
            expect(pa.centerY + pa.height / 2).toBeLessThanOrEqual(top + t.mockupSize.height * scale + 1e-9);
            // Centred on the canvas.
            expect(pa.centerX).toBeCloseTo(CANVAS_WIDTH / 2, 9);
            expect(pa.centerY).toBeCloseTo(g.canvasHeight / 2, 9);
            // The tighter canvas side is at least 80% print area.
            const fill = Math.max(pa.width / CANVAS_WIDTH, pa.height / g.canvasHeight);
            expect(fill).toBeGreaterThan(0.8);
          });

          it("uses the orientation's canvas height", () => {
            expect(g.canvasHeight).toBe(orientation === "portrait" ? 600 : 420);
          });

          it("does no per-object print fee", () => {
            expect(t.printFee).toBe("included");
          });
        });
      }
    }
  }

  it("gives every puzzle size the same aspect ratio (ISO A), so a size switch moves nothing", () => {
    const ratios = PHOTO_PRODUCTS.puzzle.sizes
      .filter((s) => s.channel === "shop")
      .map((s) => {
        const g = templateGeometry(photoTemplate("puzzle", s.key, "portrait")!);
        return g.printArea.width / g.printArea.height;
      });
    for (const r of ratios) expect(rel(r, ratios[0])).toBeLessThan(0.01);
  });

  it("changes the canvas print area slightly between sizes, because the wrap is fixed in cm", () => {
    const ratio = (k: string) => {
      const g = templateGeometry(photoTemplate("canvas_print", k, "portrait")!);
      return g.printArea.width / g.printArea.height;
    };
    // A4 + 3 cm wrap: 27 × 35.7; A2 + wrap: 48 × 65.4.
    expect(ratio("A4")).toBeCloseTo(27 / 35.7, 9);
    expect(ratio("A2")).toBeCloseTo(48 / 65.4, 9);
    expect(ratio("A4")).not.toBeCloseTo(ratio("A2"), 2);
  });

  it("measures an A3 canvas correctly in centimetres", () => {
    const g = templateGeometry(photoTemplate("canvas_print", "A3", "landscape")!);
    expect(g.printAreaCm).toEqual({ width: 48, height: 35.7 });
  });
});

describe("puzzleGrid", () => {
  it("lands near the advertised piece counts", () => {
    expect(puzzleGrid(24, 10.5, 14.8)).toEqual({ cols: 4, rows: 6 });
    expect(puzzleGrid(190, 21, 29.7)).toEqual({ cols: 12, rows: 16 });
    expect(puzzleGrid(380, 29.7, 42)).toEqual({ cols: 16, rows: 24 });
  });

  it("swaps columns and rows for landscape", () => {
    expect(puzzleGrid(190, 29.7, 21)).toEqual({ cols: 16, rows: 12 });
  });

  it("stays within 5% of the advertised count on every puzzle size and orientation", () => {
    for (const s of PHOTO_PRODUCTS.puzzle.sizes) {
      for (const [w, h] of [[s.widthCm, s.heightCm], [s.heightCm, s.widthCm]]) {
        const { cols, rows } = puzzleGrid(s.pieces!, w, h);
        expect(rel(cols * rows, s.pieces!)).toBeLessThan(0.05);
      }
    }
  });

  it("never returns an empty grid", () => {
    expect(puzzleGrid(1, 10, 100)).toEqual({ cols: 1, rows: 1 });
  });
});

describe("generated mockup", () => {
  const t = photoTemplate("puzzle", "A4", "portrait")!;

  it("is an SVG of the template's mockup size", () => {
    const svg = buildPhotoMockupSvg(t);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(`width="${t.mockupSize.width.toFixed(2)}"`);
    expect(svg).toContain(`height="${t.mockupSize.height.toFixed(2)}"`);
  });

  it("is a data URL, so the canvas stays CORS-clean", () => {
    const url = photoMockupDataUrl(t);
    expect(url.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(url.split(",")[1])).toBe(buildPhotoMockupSvg(t));
  });
});

describe("sortLocalSizes", () => {
  it("orders photo product sizes by their template, smallest first", () => {
    expect(sortLocalSizes(["A0", "A3", "A4", "A2", "A1"], "canvas_print")).toEqual([
      "A4", "A3", "A2", "A1", "A0",
    ]);
    expect(sortLocalSizes(["A3+", "A3", "A6", "A4"], "puzzle")).toEqual([
      "A6", "A4", "A3", "A3+",
    ]);
  });

  it("keeps the clothing order for other products", () => {
    expect(sortLocalSizes(["XL", "S", "M"], null)).toEqual(["S", "M", "XL"]);
  });

  it("puts unknown sizes last, in their original order", () => {
    expect(sortLocalSizes(["B", "M", "A", "S"], null)).toEqual(["S", "M", "B", "A"]);
    expect(sortLocalSizes(["40×40", "330ml"], "basic_mug")).toEqual(["40×40", "330ml"]);
  });

  it("does not mutate its input", () => {
    const input = ["L", "S"];
    sortLocalSizes(input, null);
    expect(input).toEqual(["L", "S"]);
  });
});

// ── Admin and storefront helpers (step 7) ─────────────────────────────────────

import { getMockupTemplates, isDesignableMockup } from "@/lib/designer/mockupConfig";
import { photoSizeOptions, photoVariantSizeProblem } from "@/lib/designer/photoTemplates";

describe("admin template list", () => {
  it("offers the photo products after the fixed templates", () => {
    const keys = getMockupTemplates().map((t) => t.key);
    expect(keys.slice(-2)).toEqual(["canvas_print", "puzzle"]);
    expect(keys).toContain("basic_mug");
    expect(getMockupTemplates().find((t) => t.key === "puzzle")?.label).toBe("Puzzle (fotótermék)");
  });

  it("counts photo products as designable, but not unknown types", () => {
    expect(isDesignableMockup("canvas_print")).toBe(true);
    expect(isDesignableMockup("basic_mug")).toBe(true);
    expect(isDesignableMockup("nope")).toBe(false);
    expect(isDesignableMockup(null)).toBe(false);
  });
});

describe("photo variant sizes in the admin", () => {
  it("lists every template size, marking the order-form-only ones", () => {
    const options = photoSizeOptions("canvas_print")!;
    expect(options.map((o) => o.key)).toEqual(["A4", "A3", "A2", "A1", "A0"]);
    expect(options[0].label).toBe("A4 – 21 × 29,7 cm");
    expect(options[4].label).toBe("A0 – 84,1 × 118,9 cm (csak megrendelő lap)");
    expect(photoSizeOptions("puzzle")![1].label).toBe("A4 – 21 × 29,7 cm, kb. 190 db");
  });

  it("has no size list for other products", () => {
    expect(photoSizeOptions("basic_mug")).toBeNull();
    expect(photoSizeOptions(null)).toBeNull();
  });

  it("refuses a size the template does not have, in Hungarian", () => {
    expect(photoVariantSizeProblem("puzzle", "A3+")).toBeNull();
    expect(photoVariantSizeProblem("puzzle", "a4")).toBe(
      "Ennél a terméknél a méret csak ez lehet: A6, A4, A3, A3+."
    );
    expect(photoVariantSizeProblem("basic_mug", "anything")).toBeNull();
  });
});
