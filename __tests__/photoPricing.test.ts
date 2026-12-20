import { describe, it, expect, vi, beforeEach } from "vitest";

const { design, variant } = vi.hoisted(() => ({
  design: { findUnique: vi.fn() },
  variant: { findUnique: vi.fn() },
}));

vi.mock("@/lib/db", () => ({ prisma: { design, variant } }));
vi.mock("@/lib/malfini/catalog", () => ({
  findMalfiniProductBySku: vi.fn(),
  getMalfiniCostMap: vi.fn(),
}));
vi.mock("@/lib/pricing/settings", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/pricing/settings")>()),
  getPricingSettings: vi.fn().mockResolvedValue({
    printFeeSmallHuf: 2000,
    printFeeA4Huf: 3000,
    printFeeA3Huf: 3500,
  }),
}));

import { resolveLocalVariantSale, resolvePrintFeeHuf } from "@/lib/pricing/resolve";
import { photoDesignProblem } from "@/lib/pricing/printFee";
import { photoTemplate, type Orientation } from "@/lib/designer/photoTemplates";
import { templateGeometry, type PrintArea } from "@/lib/designer/templates";
import type { CanvasJson } from "@/lib/services/design";

function geometry(mockupType: string, size: string, orientation: Orientation) {
  return templateGeometry(photoTemplate(mockupType, size, orientation)!);
}

function savedArea(pa: PrintArea) {
  return {
    left: pa.centerX - pa.width / 2,
    top: pa.centerY - pa.height / 2,
    width: pa.width,
    height: pa.height,
  };
}

// A 4032 × 3024 phone photo scaled to cover the whole print area, as the designer's
// "Kitöltés" will place it: larger than A3 on an A2 canvas, and overhanging the edges.
function coverPhoto(pa: PrintArea) {
  const scale = Math.max(pa.width / 4032, pa.height / 3024);
  return {
    type: "Image",
    left: pa.centerX,
    top: pa.centerY,
    width: 4032,
    height: 3024,
    scaleX: scale,
    scaleY: scale,
  };
}

function photoDesign(
  mockupType: string,
  size: string,
  orientation: Orientation
): CanvasJson {
  const { printArea } = geometry(mockupType, size, orientation);
  return {
    front: [coverPhoto(printArea)],
    back: [],
    printAreaPx: savedArea(printArea),
    orientation,
  };
}

describe("photoDesignProblem", () => {
  const g = geometry("canvas_print", "A2", "portrait");
  const ok = photoDesign("canvas_print", "A2", "portrait");

  it("accepts a cover photo larger than A3 that overhangs the print area", () => {
    expect(photoDesignProblem(ok, g.printArea, g.printAreaCm)).toBeNull();
  });

  it("rejects an empty design", () => {
    expect(photoDesignProblem({ ...ok, front: [] }, g.printArea, g.printAreaCm)).toBe(
      "empty design"
    );
  });

  it("rejects objects on the back side", () => {
    expect(
      photoDesignProblem({ ...ok, back: [coverPhoto(g.printArea)] }, g.printArea, g.printAreaCm)
    ).toBe("objects on the back side");
  });

  it("rejects an object with unreadable geometry", () => {
    expect(
      photoDesignProblem({ ...ok, front: [{ type: "Image", width: 0 }] }, g.printArea, g.printAreaCm)
    ).toBe("unreadable object geometry");
  });

  it("rejects a design without a saved print area", () => {
    const { printAreaPx: _omit, ...rest } = ok;
    void _omit;
    expect(photoDesignProblem(rest, g.printArea, g.printAreaCm)).toBe("no saved print area");
  });

  it("rejects a design laid out for another canvas size (A4 design, A2 bought)", () => {
    const a4 = photoDesign("canvas_print", "A4", "portrait");
    expect(photoDesignProblem(a4, g.printArea, g.printAreaCm)).toMatch(/does not match/);
  });

  it("rejects a design laid out for the other orientation", () => {
    const land = photoDesign("canvas_print", "A2", "landscape");
    expect(photoDesignProblem(land, g.printArea, g.printAreaCm)).toMatch(/does not match/);
  });

  it("tolerates sub-pixel noise in the saved print area", () => {
    const noisy = { ...ok, printAreaPx: { ...ok.printAreaPx!, width: ok.printAreaPx!.width + 0.4 } };
    expect(photoDesignProblem(noisy, g.printArea, g.printAreaCm)).toBeNull();
  });

  it("rejects a non-numeric saved print area", () => {
    const bad = { ...ok, printAreaPx: { ...ok.printAreaPx!, left: "0" as unknown as number } };
    expect(photoDesignProblem(bad, g.printArea, g.printAreaCm)).toMatch(/does not match/);
  });

  it("accepts puzzles of the same ISO size whichever way the design is checked", () => {
    const p = geometry("puzzle", "A4", "landscape");
    expect(
      photoDesignProblem(photoDesign("puzzle", "A4", "landscape"), p.printArea, p.printAreaCm)
    ).toBeNull();
  });
});

describe("resolvePrintFeeHuf — photo products", () => {
  beforeEach(() => vi.clearAllMocks());

  function setup(mockupType: string | null, size: string, canvasJson: CanvasJson) {
    design.findUnique.mockResolvedValue({ canvasJson });
    variant.findUnique.mockResolvedValue({ size, product: { mockupType } });
  }
  const ref = { source: "local" as const, variantId: "v1", designId: "d1" };

  it("charges nothing for a valid canvas design", async () => {
    setup("canvas_print", "A2", photoDesign("canvas_print", "A2", "portrait"));
    expect(await resolvePrintFeeHuf(ref)).toBe(0);
  });

  it("charges nothing for a valid landscape puzzle design", async () => {
    setup("puzzle", "A3", photoDesign("puzzle", "A3", "landscape"));
    expect(await resolvePrintFeeHuf(ref)).toBe(0);
  });

  it("rejects a design made for another size", async () => {
    setup("canvas_print", "A2", photoDesign("canvas_print", "A4", "portrait"));
    expect(await resolvePrintFeeHuf(ref)).toBeNull();
  });

  it("rejects a design without an orientation", async () => {
    const d = photoDesign("canvas_print", "A3", "portrait");
    delete d.orientation;
    setup("canvas_print", "A3", d);
    expect(await resolvePrintFeeHuf(ref)).toBeNull();
  });

  it("rejects a forged orientation value", async () => {
    const d = { ...photoDesign("canvas_print", "A3", "portrait"), orientation: "square" as Orientation };
    setup("canvas_print", "A3", d);
    expect(await resolvePrintFeeHuf(ref)).toBeNull();
  });

  it("rejects an order-form-only size even with a matching design", async () => {
    setup("canvas_print", "A0", photoDesign("canvas_print", "A0", "portrait"));
    expect(await resolvePrintFeeHuf(ref)).toBeNull();
  });

  it("rejects a size the template does not know", async () => {
    setup("canvas_print", "A4-es", photoDesign("canvas_print", "A4", "portrait"));
    expect(await resolvePrintFeeHuf(ref)).toBeNull();
  });

  it("still prices a mug per object, ignoring any orientation", async () => {
    // One 5 × 5 cm-ish object on the mug wrap: the small tier.
    setup("basic_mug", "330ml", {
      front: [{ type: "Image", width: 100, height: 100, scaleX: 0.5, scaleY: 0.5 }],
      back: [],
      orientation: "landscape",
    });
    expect(await resolvePrintFeeHuf(ref)).toBe(2000);
  });

  it("still rejects a mug object larger than A3", async () => {
    setup("basic_mug", "330ml", {
      front: [{ type: "Image", width: 4000, height: 4000, scaleX: 1, scaleY: 1 }],
      back: [],
    });
    expect(await resolvePrintFeeHuf(ref)).toBeNull();
  });
});

describe("resolveLocalVariantSale", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sells a webshop canvas size and requires a design", async () => {
    variant.findUnique.mockResolvedValue({ price: 12500, size: "A3", product: { mockupType: "canvas_print" } });
    expect(await resolveLocalVariantSale("v1")).toEqual({
      priceHuf: 12500,
      sellable: true,
      requiresDesign: true,
    });
  });

  it("refuses order-form-only sizes", async () => {
    variant.findUnique.mockResolvedValue({ price: 6490, size: "A3+", product: { mockupType: "puzzle" } });
    expect((await resolveLocalVariantSale("v1"))?.sellable).toBe(false);
  });

  it("refuses every variant of an order-form-only product", async () => {
    variant.findUnique.mockResolvedValue({
      price: 3990,
      size: "Egy méret",
      product: { mockupType: null, orderFormOnly: true },
    });
    expect((await resolveLocalVariantSale("v1"))?.sellable).toBe(false);
  });

  it("leaves mugs and undesignable products as they were", async () => {
    variant.findUnique.mockResolvedValue({ price: 3490, size: "330ml", product: { mockupType: "basic_mug" } });
    expect(await resolveLocalVariantSale("v1")).toEqual({
      priceHuf: 3490,
      sellable: true,
      requiresDesign: false,
    });
    variant.findUnique.mockResolvedValue({ price: 990, size: "uni", product: { mockupType: null } });
    expect((await resolveLocalVariantSale("v1"))?.requiresDesign).toBe(false);
  });

  it("returns null for a missing variant", async () => {
    variant.findUnique.mockResolvedValue(null);
    expect(await resolveLocalVariantSale("nope")).toBeNull();
  });
});
