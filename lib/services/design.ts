import { prisma } from "@/lib/db";
import { createSupabaseAdmin, BUCKET_DESIGNS } from "@/lib/supabase";
import type { Prisma } from "@/lib/generated/prisma/client";

export interface CanvasJson {
  front: unknown[];
  back: unknown[];
  // Print area pixel boundaries stored at save-time — used to crop the SVG export.
  // Absent in designs saved before this feature was added (falls back to full canvas).
  printAreaPx?: { left: number; top: number; width: number; height: number };
}

// ── Canvas dimensions — must match DesignerCanvas.tsx ─────────────────────────
const CANVAS_WIDTH = 500;
const CANVAS_HEIGHT = 600;

// Layout of the combined front+back SVG (gap between panels + label strip below).
const GAP = 16;
const LABEL_HEIGHT = 28;

// ── Fabric object shapes ──────────────────────────────────────────────────────

interface FabricBaseJson {
  type?: string;
  left?: number;
  top?: number;
  angle?: number;
  scaleX?: number;
  scaleY?: number;
}

interface FabricITextJson extends FabricBaseJson {
  type: "i-text";
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fill?: string;
  fontWeight?: string | number;
  fontStyle?: string;
  lineHeight?: number;
}

interface FabricImageJson extends FabricBaseJson {
  type: "image";
  src?: string;
  width?: number;
  height?: number;
}

// ── SVG helpers ───────────────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fabricObjectToSvgElement(obj: unknown): string | null {
  if (!obj || typeof obj !== "object") return null;
  const base = obj as FabricBaseJson;

  const left = base.left ?? 0;
  const top = base.top ?? 0;
  const angle = base.angle ?? 0;
  const scaleX = base.scaleX ?? 1;
  const scaleY = base.scaleY ?? 1;

  // All user objects use center origin. Build the transform by:
  //   1. translate to the center point
  //   2. rotate around that center
  //   3. scale (so the object is drawn at natural size relative to its center)
  const parts: string[] = [`translate(${left}, ${top})`];
  if (angle !== 0) parts.push(`rotate(${angle})`);
  if (scaleX !== 1 || scaleY !== 1) parts.push(`scale(${scaleX}, ${scaleY})`);
  const transform = parts.join(" ");

  // Fabric v7 serializes types as "IText" / "Image"; older versions used "i-text" / "image".
  // Normalise to lowercase + strip hyphens so both work.
  const typeKey = (base.type ?? "").toLowerCase().replace(/-/g, "");

  if (typeKey === "itext") {
    const t = obj as FabricITextJson;
    const text = t.text ?? "";
    const fontSize = t.fontSize ?? 16;
    const fontFamily = t.fontFamily ?? "sans-serif";
    const fill = typeof t.fill === "string" ? t.fill : "#000000";
    const fontWeight = t.fontWeight ?? "normal";
    const fontStyle = t.fontStyle ?? "normal";
    const lineHeightFactor = t.lineHeight ?? 1.16;
    const lineHeightPx = fontSize * lineHeightFactor;

    const lines = text.split("\n");
    // Center the text block vertically around the translate point.
    // dy on the first tspan offsets above center; subsequent tspans step down.
    const startDy = -((lines.length - 1) * lineHeightPx) / 2;

    const tspans = lines
      .map((line, i) => {
        const dy = i === 0 ? startDy : lineHeightPx;
        return `<tspan x="0" dy="${dy.toFixed(2)}">${escapeXml(line || " ")}</tspan>`;
      })
      .join("");

    return (
      `<text transform="${transform}"` +
      ` font-family="${escapeXml(String(fontFamily))}"` +
      ` font-size="${fontSize}"` +
      ` fill="${escapeXml(fill)}"` +
      ` font-weight="${fontWeight}"` +
      ` font-style="${fontStyle}"` +
      ` text-anchor="middle"` +
      ` dominant-baseline="central">${tspans}</text>`
    );
  }

  if (typeKey === "image") {
    const img = obj as FabricImageJson;
    const src = img.src ?? "";
    const w = img.width ?? 100;
    const h = img.height ?? 100;
    // Draw with center at (0, 0) within the transformed coordinate space.
    return (
      `<image transform="${transform}" href="${escapeXml(src)}"` +
      ` x="${(-w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}"` +
      ` width="${w}" height="${h}"/>`
    );
  }

  return null;
}

/**
 * Converts an array of serialized Fabric objects to an SVG string.
 * The viewBox crops to the print area so only the printable zone is shown.
 * Pure function — no side effects, suitable for unit testing.
 */
export function buildSvgFromObjects(
  objects: unknown[],
  viewLeft: number,
  viewTop: number,
  viewWidth: number,
  viewHeight: number,
): string {
  const elements = objects
    .map(fabricObjectToSvgElement)
    .filter((el): el is string => el !== null)
    .join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"`,
    `     width="${viewWidth}" height="${viewHeight}" viewBox="${viewLeft} ${viewTop} ${viewWidth} ${viewHeight}">`,
    elements ? `  ${elements}` : "",
    `</svg>`,
  ]
    .join("\n")
    .trim();
}

/**
 * Builds the full design SVG from a CanvasJson record.
 * - If only the front has objects: returns a single 500×600 SVG.
 * - If both sides have objects: returns a combined SVG with front and back
 *   panels side by side, labelled "Elől" / "Hátul".
 */
export function buildDesignSvg(canvasJson: CanvasJson): string {
  const frontObjects = Array.isArray(canvasJson.front) ? canvasJson.front : [];
  const backObjects = Array.isArray(canvasJson.back) ? canvasJson.back : [];
  const hasBack = backObjects.length > 0;

  // Crop to the print area if the boundaries were saved; fall back to full canvas.
  const pa = canvasJson.printAreaPx;
  const vLeft   = pa?.left   ?? 0;
  const vTop    = pa?.top    ?? 0;
  const vWidth  = pa?.width  ?? CANVAS_WIDTH;
  const vHeight = pa?.height ?? CANVAS_HEIGHT;

  if (!hasBack) {
    return buildSvgFromObjects(frontObjects, vLeft, vTop, vWidth, vHeight);
  }

  const totalWidth  = vWidth * 2 + GAP;
  const totalHeight = vHeight + LABEL_HEIGHT;

  const frontElements = frontObjects
    .map(fabricObjectToSvgElement)
    .filter((el): el is string => el !== null)
    .join("\n    ");

  const backElements = backObjects
    .map(fabricObjectToSvgElement)
    .filter((el): el is string => el !== null)
    .join("\n    ");

  // The two panels each use the print area viewBox via a nested <svg>.
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">
  <!-- Front panel -->
  <svg x="0" y="0" width="${vWidth}" height="${vHeight}" viewBox="${vLeft} ${vTop} ${vWidth} ${vHeight}">
    ${frontElements}
  </svg>
  <text x="${vWidth / 2}" y="${vHeight + LABEL_HEIGHT - 8}" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#6b7280">Elől</text>
  <!-- Back panel -->
  <svg x="${vWidth + GAP}" y="0" width="${vWidth}" height="${vHeight}" viewBox="${vLeft} ${vTop} ${vWidth} ${vHeight}">
    ${backElements}
  </svg>
  <text x="${vWidth + GAP + vWidth / 2}" y="${vHeight + LABEL_HEIGHT - 8}" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#6b7280">Hátul</text>
</svg>`;
}

/**
 * Returns the intrinsic pixel size of the SVG that buildDesignSvg produces, so
 * the admin preview can reserve the correct aspect ratio. The printable area is
 * portrait for shirts, wide for mugs, square for pillows, etc. — a fixed-size
 * container would distort them all into the same box.
 */
export function getDesignSvgSize(canvasJson: CanvasJson): {
  width: number;
  height: number;
} {
  const backObjects = Array.isArray(canvasJson.back) ? canvasJson.back : [];
  const hasBack = backObjects.length > 0;
  const pa = canvasJson.printAreaPx;
  const vWidth = pa?.width ?? CANVAS_WIDTH;
  const vHeight = pa?.height ?? CANVAS_HEIGHT;
  if (!hasBack) return { width: vWidth, height: vHeight };
  return { width: vWidth * 2 + GAP, height: vHeight + LABEL_HEIGHT };
}

// ── Database operations ───────────────────────────────────────────────────────

/**
 * Returns the canvas JSON of one of an order's designs, or null if the design does not
 * belong to the order (or its canvas was already erased at the 45-day lifecycle). An order
 * holds one design per designed line. Used by the admin design-preview route to
 * rebuild the SVG on the fly and serve it inline (see the route for why we don't link the
 * Supabase public URL directly).
 */
export async function getDesignCanvasByOrderId(
  orderId: string,
  designId: string
): Promise<CanvasJson | null> {
  // The design must belong to the order — either to one of its lines or, on a legacy
  // single-item order, to the order itself.
  const design = await prisma.design.findFirst({
    where: {
      id: designId,
      OR: [{ orderItem: { orderId } }, { order: { id: orderId } }],
    },
    select: { canvasJson: true },
  });
  const json = design?.canvasJson;
  return json ? (json as unknown as CanvasJson) : null;
}

/**
 * Pre-creates a Design record when the customer clicks "Add to cart" in the designer.
 * The SVG export happens later, triggered by the Stripe webhook (see exportDesignSvg).
 */
export async function createDesign(canvasJson: CanvasJson) {
  return prisma.design.create({
    data: {
      canvasJson: canvasJson as unknown as Prisma.InputJsonValue,
      expiresAt: designExpiry(),
    },
    select: { id: true },
  });
}

// A design lives 45 days from its last save (the designs bucket keeps files as long).
const DESIGN_LIFETIME_MS = 45 * 24 * 60 * 60 * 1000;

function designExpiry(): Date {
  return new Date(Date.now() + DESIGN_LIFETIME_MS);
}

// A design the customer may still change: not yet part of an order, and not expired.
// Once an order holds it, its canvas is the production file and must never change.
function editableDesignWhere(designId: string): Prisma.DesignWhereInput {
  return {
    id: designId,
    expiresAt: { gt: new Date() },
    orderItem: { is: null },
    order: { is: null },
  };
}

/**
 * The canvas of a design in the cart, for reopening it in the designer. Null when the
 * design does not exist, has expired, or already belongs to an order.
 */
export async function getEditableDesignCanvas(designId: string): Promise<CanvasJson | null> {
  const design = await prisma.design.findFirst({
    where: editableDesignWhere(designId),
    select: { canvasJson: true },
  });
  const json = design?.canvasJson;
  return json ? (json as unknown as CanvasJson) : null;
}

/**
 * Overwrites a cart design with its edited canvas and restarts its 45-day lifetime, so an
 * edit does not leave a second copy behind. One conditional update, so a design an order
 * took meanwhile is never changed. Returns false when the design could not be updated
 * (missing, expired or ordered); the caller then saves the edit as a new design.
 */
export async function updateDesign(designId: string, canvasJson: CanvasJson): Promise<boolean> {
  const { count } = await prisma.design.updateMany({
    where: editableDesignWhere(designId),
    data: {
      canvasJson: canvasJson as unknown as Prisma.InputJsonValue,
      expiresAt: designExpiry(),
      // The old picture no longer matches; the caller stores the new one if it has one.
      previewUrl: null,
    },
  });
  return count === 1;
}

/**
 * Uploads a client-captured PNG preview (product mockup + design, as the customer
 * saw it) to Supabase Storage and stores its URL on the Design. Returns that public URL
 * (the cart shows it), or null for a value that is not a PNG data URL. Best-effort: the
 * caller should catch and log without failing the design save.
 */
export async function saveDesignPreview(
  designId: string,
  dataUrl: string,
): Promise<string | null> {
  const match = /^data:image\/png;base64,([\s\S]+)$/.exec(dataUrl);
  if (!match) return null; // not a PNG data URL — ignore
  const buffer = Buffer.from(match[1], "base64");

  const supabase = createSupabaseAdmin();
  const fileName = `${designId}-preview.png`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_DESIGNS)
    .upload(fileName, buffer, { contentType: "image/png", upsert: true });
  if (uploadError) {
    throw new Error(`Preview upload failed for ${fileName}: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(BUCKET_DESIGNS)
    .getPublicUrl(fileName);

  // An edited design overwrites the same file, so the URL carries a version: without it
  // the browser (and the CDN) would keep showing the picture from before the edit.
  const previewUrl = `${urlData.publicUrl}?v=${Date.now()}`;
  await prisma.design.update({
    where: { id: designId },
    data: { previewUrl },
  });
  return previewUrl;
}

/**
 * Renders the design to SVG and uploads it to Supabase Storage (designs bucket).
 * Called from the Stripe webhook after order creation. Updates Design.svgUrl on success.
 * Errors are thrown — callers should catch and log without failing the webhook.
 */
export async function exportDesignSvg(designId: string): Promise<void> {
  const design = await prisma.design.findUnique({ where: { id: designId } });
  if (!design) throw new Error(`Design not found: ${designId}`);

  const canvasJson = design.canvasJson as unknown as CanvasJson;
  const svgContent = buildDesignSvg(canvasJson);

  const supabase = createSupabaseAdmin();
  const fileName = `${designId}.svg`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_DESIGNS)
    .upload(fileName, Buffer.from(svgContent, "utf-8"), {
      contentType: "image/svg+xml",
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Supabase upload failed for ${fileName}: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(BUCKET_DESIGNS)
    .getPublicUrl(fileName);

  await prisma.design.update({
    where: { id: designId },
    data: { svgUrl: urlData.publicUrl },
  });
}
