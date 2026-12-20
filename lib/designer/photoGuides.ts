// Canvas-pixel geometry of the photo product guides (canvas print, puzzle), drawn by
// DesignerCanvas: the wrap band of a canvas print, a puzzle's safe margin and cut lines,
// and the frame edge shown in the preview. Pure — derived from the template and the print
// area the designer already uses, so it is unit-tested without a canvas.
//
// Guides are drawn over (or under) the customer's design, never saved and never printed.

import type { PrintArea, PrintSizeCm } from "./templates";
import { puzzleGrid, type PhotoTemplate } from "./photoTemplates";

export interface RectPx {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PointPx {
  x: number;
  y: number;
}

export interface PhotoGuideGeometry {
  // The whole printed area (canvas print: front face + wrap).
  print: RectPx;
  // The finished front face (canvas print) / the board (puzzle).
  face: RectPx;
  // Wrap band width in canvas px (0 for a puzzle).
  wrapPx: number;
  // Content inside this rect is safe from the cut (puzzle); null when there is no margin.
  safe: RectPx | null;
  puzzle: { cols: number; rows: number } | null;
  // How far the frame's side shows in the preview, in canvas px (canvas print only).
  edgeDepthPx: number;
}

// The preview shows the frame's side at a little over half the wrap width, as if seen
// slightly from the right and below — capped so a large print does not look like a box.
const EDGE_DEPTH_RATIO = 0.55;
const EDGE_DEPTH_MAX_PX = 16;

export function photoGuideGeometry(
  printArea: PrintArea,
  printAreaCm: PrintSizeCm,
  template: PhotoTemplate
): PhotoGuideGeometry {
  const pxPerCm = printArea.width / printAreaCm.width;
  const print: RectPx = {
    left: printArea.centerX - printArea.width / 2,
    top: printArea.centerY - printArea.height / 2,
    width: printArea.width,
    height: printArea.height,
  };
  const wrapPx = template.wrapCm * pxPerCm;
  const face = inset(print, wrapPx);
  const safePx = template.safeCm * pxPerCm;

  return {
    print,
    face,
    wrapPx,
    safe: safePx > 0 ? inset(face, safePx) : null,
    puzzle:
      template.overlay === "puzzle" && template.pieces
        ? puzzleGrid(template.pieces, template.faceCm.width, template.faceCm.height)
        : null,
    edgeDepthPx:
      template.kind === "canvas" ? Math.min(wrapPx * EDGE_DEPTH_RATIO, EDGE_DEPTH_MAX_PX) : 0,
  };
}

function inset(r: RectPx, by: number): RectPx {
  return {
    left: r.left + by,
    top: r.top + by,
    width: Math.max(0, r.width - 2 * by),
    height: Math.max(0, r.height - 2 * by),
  };
}

/**
 * SVG path of the wrap band: the print area minus the face, to fill with the even-odd
 * rule. The face's subpath runs the other way, so non-zero filling works too.
 */
export function wrapBandPath(print: RectPx, face: RectPx): string {
  const f = (n: number) => n.toFixed(2);
  return (
    `M ${f(print.left)} ${f(print.top)} h ${f(print.width)} v ${f(print.height)} h ${f(-print.width)} Z ` +
    `M ${f(face.left)} ${f(face.top)} v ${f(face.height)} h ${f(face.width)} v ${f(-face.height)} Z`
  );
}

/** The four corner squares of the wrap band: folded away at the frame's corners. */
export function wrapCorners(print: RectPx, wrapPx: number): RectPx[] {
  const right = print.left + print.width - wrapPx;
  const bottom = print.top + print.height - wrapPx;
  return [
    { left: print.left, top: print.top, width: wrapPx, height: wrapPx },
    { left: right, top: print.top, width: wrapPx, height: wrapPx },
    { left: print.left, top: bottom, width: wrapPx, height: wrapPx },
    { left: right, top: bottom, width: wrapPx, height: wrapPx },
  ];
}

/**
 * The frame's right and bottom side as seen in the preview: parallelograms leaving the
 * face's right and bottom edges, `depth` px deep. They lie inside the wrap band, so the
 * printed wrap is what shows on them.
 */
export function canvasEdgePolygons(
  face: RectPx,
  depth: number
): { right: PointPx[]; bottom: PointPx[] } {
  const x2 = face.left + face.width;
  const y2 = face.top + face.height;
  return {
    right: [
      { x: x2, y: face.top },
      { x: x2 + depth, y: face.top + depth },
      { x: x2 + depth, y: y2 + depth },
      { x: x2, y: y2 },
    ],
    bottom: [
      { x: face.left, y: y2 },
      { x: x2, y: y2 },
      { x: x2 + depth, y: y2 + depth },
      { x: face.left + depth, y: y2 + depth },
    ],
  };
}

/**
 * SVG path of a puzzle's cut lines over `rect`: the inner edges of a cols × rows grid,
 * each with a classic knob that points one way or the other. The pattern is seeded, so a
 * design looks the same every time it is opened (and in its preview picture).
 * Outer edges are not drawn — the board's edge is.
 */
export function puzzlePathData(
  rect: RectPx,
  cols: number,
  rows: number,
  seed = 7
): string {
  let state = seed;
  // Small LCG: deterministic, and good enough to pick a knob direction.
  const flip = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280 < 0.5 ? 1 : -1;
  };
  const cw = rect.width / cols;
  const ch = rect.height / rows;
  const depth = Math.min(cw, ch) * 0.24;
  const parts: string[] = [];

  for (let j = 1; j < rows; j++) {
    const y = rect.top + j * ch;
    parts.push(`M ${fmt(rect.left)} ${fmt(y)}`);
    for (let i = 0; i < cols; i++) {
      parts.push(knobEdge(rect.left + i * cw, y, 1, 0, cw, depth, flip()));
    }
  }
  for (let i = 1; i < cols; i++) {
    const x = rect.left + i * cw;
    parts.push(`M ${fmt(x)} ${fmt(rect.top)}`);
    for (let j = 0; j < rows; j++) {
      parts.push(knobEdge(x, rect.top + j * ch, 0, 1, ch, depth, flip()));
    }
  }
  return parts.join(" ");
}

function fmt(n: number): string {
  return n.toFixed(1);
}

// One cell edge from (x0, y0), `len` px along the unit direction (dx, dy), with a knob
// `depth` px deep on the side given by `sign`. Drawn from an L segment, four cubic
// Béziers (neck in, bulb, neck out) and a closing L, in edge-local (u, v) coordinates.
function knobEdge(
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  len: number,
  depth: number,
  sign: number
): string {
  const nx = -dy * sign;
  const ny = dx * sign;
  const p = (u: number, v: number) =>
    `${fmt(x0 + dx * u * len + nx * v * depth)} ${fmt(y0 + dy * u * len + ny * v * depth)}`;
  return (
    `L ${p(0.36, 0)} ` +
    `C ${p(0.42, 0)} ${p(0.45, 0.25)} ${p(0.4, 0.45)} ` +
    `C ${p(0.34, 0.72)} ${p(0.4, 1)} ${p(0.5, 1)} ` +
    `C ${p(0.6, 1)} ${p(0.66, 0.72)} ${p(0.6, 0.45)} ` +
    `C ${p(0.55, 0.25)} ${p(0.58, 0)} ${p(0.64, 0)} ` +
    `L ${p(1, 0)}`
  );
}

/**
 * Uniform scale that makes a w × h object cover ("cover": no gap, overhang cropped) or
 * fit entirely inside ("contain": whole picture, gaps on two sides) a rect.
 */
export function fitScale(
  w: number,
  h: number,
  rect: { width: number; height: number },
  mode: "cover" | "contain"
): number {
  const sx = rect.width / w;
  const sy = rect.height / h;
  return mode === "cover" ? Math.max(sx, sy) : Math.min(sx, sy);
}
