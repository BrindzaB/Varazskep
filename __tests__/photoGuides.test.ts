import { describe, it, expect } from "vitest";
import {
  canvasEdgePolygons,
  fitScale,
  photoGuideGeometry,
  puzzlePathData,
  wrapBandPath,
  wrapCorners,
} from "@/lib/designer/photoGuides";
import { photoTemplate, type Orientation } from "@/lib/designer/photoTemplates";
import { templateGeometry } from "@/lib/designer/templates";

function guides(mockupType: string, size: string, orientation: Orientation) {
  const t = photoTemplate(mockupType, size, orientation)!;
  const g = templateGeometry(t);
  return { t, g, geo: photoGuideGeometry(g.printArea, g.printAreaCm, t) };
}

describe("photoGuideGeometry — canvas print", () => {
  const { g, geo } = guides("canvas_print", "A3", "portrait");
  const pxPerCm = g.printArea.width / g.printAreaCm.width;

  it("puts the print area where the designer's print area is", () => {
    expect(geo.print.left).toBeCloseTo(g.printArea.centerX - g.printArea.width / 2, 9);
    expect(geo.print.width).toBeCloseTo(g.printArea.width, 9);
  });

  it("insets the face by the 3 cm wrap on every side", () => {
    expect(geo.wrapPx).toBeCloseTo(3 * pxPerCm, 9);
    expect(geo.face.width / pxPerCm).toBeCloseTo(29.7, 6);
    expect(geo.face.height / pxPerCm).toBeCloseTo(42, 6);
    expect(geo.face.left - geo.print.left).toBeCloseTo(geo.wrapPx, 9);
    expect(geo.face.top - geo.print.top).toBeCloseTo(geo.wrapPx, 9);
  });

  it("has no safe margin and no puzzle grid", () => {
    expect(geo.safe).toBeNull();
    expect(geo.puzzle).toBeNull();
  });

  it("shows a frame edge no deeper than the wrap and at most 16 px", () => {
    expect(geo.edgeDepthPx).toBeGreaterThan(0);
    expect(geo.edgeDepthPx).toBeLessThanOrEqual(Math.min(geo.wrapPx, 16));
  });
});

describe("photoGuideGeometry — puzzle", () => {
  it("uses the whole print area as the board, with a 1 cm safe margin", () => {
    const { g, geo } = guides("puzzle", "A4", "portrait");
    const pxPerCm = g.printArea.width / g.printAreaCm.width;
    expect(geo.wrapPx).toBe(0);
    expect(geo.face).toEqual(geo.print);
    expect(geo.safe!.left - geo.face.left).toBeCloseTo(pxPerCm, 9);
    expect(geo.edgeDepthPx).toBe(0);
  });

  it("orients the piece grid with the board", () => {
    expect(guides("puzzle", "A4", "portrait").geo.puzzle).toEqual({ cols: 12, rows: 16 });
    expect(guides("puzzle", "A4", "landscape").geo.puzzle).toEqual({ cols: 16, rows: 12 });
  });
});

describe("wrapBandPath / wrapCorners", () => {
  const print = { left: 10, top: 20, width: 100, height: 200 };
  const face = { left: 15, top: 25, width: 90, height: 190 };

  it("draws the outer rect and the face as two closed subpaths", () => {
    const d = wrapBandPath(print, face);
    expect(d.match(/M /g)).toHaveLength(2);
    expect(d.match(/Z/g)).toHaveLength(2);
    expect(d.startsWith("M 10.00 20.00")).toBe(true);
  });

  it("places a wrap-sized square in each corner", () => {
    const corners = wrapCorners(print, 5);
    expect(corners).toHaveLength(4);
    expect(corners[0]).toEqual({ left: 10, top: 20, width: 5, height: 5 });
    expect(corners[3]).toEqual({ left: 105, top: 215, width: 5, height: 5 });
  });
});

describe("canvasEdgePolygons", () => {
  it("leaves the face's right and bottom edge, depth px deep", () => {
    const { right, bottom } = canvasEdgePolygons({ left: 0, top: 0, width: 100, height: 50 }, 10);
    expect(right).toEqual([
      { x: 100, y: 0 },
      { x: 110, y: 10 },
      { x: 110, y: 60 },
      { x: 100, y: 50 },
    ]);
    expect(bottom[0]).toEqual({ x: 0, y: 50 });
    expect(bottom[2]).toEqual({ x: 110, y: 60 });
  });

  it("stays inside the wrap band of a real canvas print", () => {
    const { geo } = guides("canvas_print", "A4", "landscape");
    const { right } = canvasEdgePolygons(geo.face, geo.edgeDepthPx);
    const maxX = Math.max(...right.map((p) => p.x));
    const maxY = Math.max(...right.map((p) => p.y));
    expect(maxX).toBeLessThanOrEqual(geo.print.left + geo.print.width + 1e-9);
    expect(maxY).toBeLessThanOrEqual(geo.print.top + geo.print.height + 1e-9);
  });
});

describe("puzzlePathData", () => {
  const rect = { left: 0, top: 0, width: 120, height: 160 };

  it("draws one subpath per inner grid line", () => {
    const d = puzzlePathData(rect, 3, 4);
    // (rows - 1) horizontal + (cols - 1) vertical lines.
    expect(d.match(/M /g)).toHaveLength(3 + 2);
    // Four Bézier curves per cell edge: 3 cols × 3 inner rows + 2 inner cols × 4 rows.
    expect(d.match(/C /g)).toHaveLength((3 * 3 + 2 * 4) * 4);
  });

  it("is deterministic for a seed and differs between seeds", () => {
    expect(puzzlePathData(rect, 3, 4)).toBe(puzzlePathData(rect, 3, 4));
    expect(puzzlePathData(rect, 3, 4, 1)).not.toBe(puzzlePathData(rect, 3, 4, 2));
  });

  it("keeps every point within the board plus a knob's depth", () => {
    const d = puzzlePathData(rect, 3, 4);
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const depth = Math.min(40, 40) * 0.24;
    for (let i = 0; i < nums.length; i += 2) {
      expect(nums[i]).toBeGreaterThanOrEqual(-depth);
      expect(nums[i]).toBeLessThanOrEqual(120 + depth);
      expect(nums[i + 1]).toBeGreaterThanOrEqual(-depth);
      expect(nums[i + 1]).toBeLessThanOrEqual(160 + depth);
    }
  });

  it("draws nothing for a single piece", () => {
    expect(puzzlePathData(rect, 1, 1)).toBe("");
  });
});

describe("fitScale", () => {
  const area = { width: 300, height: 400 };

  it("covers: a 4:3 photo fills a portrait area, overhanging left and right", () => {
    const s = fitScale(4032, 3024, area, "cover");
    expect(3024 * s).toBeCloseTo(400, 9);
    expect(4032 * s).toBeGreaterThan(300);
  });

  it("contains: the whole photo fits, with gaps above and below", () => {
    const s = fitScale(4032, 3024, area, "contain");
    expect(4032 * s).toBeCloseTo(300, 9);
    expect(3024 * s).toBeLessThan(400);
  });
});
