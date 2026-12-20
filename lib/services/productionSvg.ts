// The production file of a design: the SVG the shop prints from, at the print area's real
// size and with the customer's original images. Kept apart from lib/services/design.ts
// because it resolves the product's print area through the pricing module (as the
// checkout does), which design.ts — used on the cart and designer paths — need not load.

import { prisma } from "@/lib/db";
import { createSupabaseAdmin, BUCKET_DESIGNS } from "@/lib/supabase";
import { resolvePrintArea, type PrintFeeRef } from "@/lib/pricing/resolve";
import { buildDesignSvg, type CanvasJson } from "@/lib/services/design";

// Public URL prefix of the designs bucket's files, for printSourceOf(). Null without the
// Supabase URL (then images link what the canvas showed).
function designUploadBase(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return url ? `${url.replace(/\/$/, "")}/storage/v1/object/public/${BUCKET_DESIGNS}/` : null;
}

/**
 * The production SVG of a design: at its real size in mm (the print area resolved from
 * the ordered product, as the checkout did) and with each customer image's original file.
 * Without a product (`ref` null, or one that no longer resolves) the size stays in px.
 */
export async function buildProductionSvg(
  canvasJson: CanvasJson,
  ref: PrintFeeRef | null
): Promise<string> {
  const area = ref ? await resolvePrintArea(ref, canvasJson).catch(() => null) : null;
  return buildDesignSvg(canvasJson, {
    printAreaCm: area?.printAreaCm,
    uploadBase: designUploadBase(),
  });
}


/**
 * Renders the design to its production SVG (buildProductionSvg) and uploads it to Supabase
 * Storage (designs bucket). Called from the Stripe webhook after order creation, with the
 * ordered product. Updates Design.svgUrl on success.
 * Errors are thrown — callers should catch and log without failing the webhook.
 */
export async function exportDesignSvg(designId: string, ref: PrintFeeRef | null): Promise<void> {
  const design = await prisma.design.findUnique({ where: { id: designId } });
  if (!design) throw new Error(`Design not found: ${designId}`);

  const canvasJson = design.canvasJson as unknown as CanvasJson;
  const svgContent = await buildProductionSvg(canvasJson, ref);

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
