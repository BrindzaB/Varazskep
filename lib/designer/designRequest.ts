import { saveDesignPreview, type CanvasJson } from "@/lib/services/design";

// The body the designer sends when it saves a design (POST /api/designs, PUT
// /api/designs/[id]): the canvas of both sides, and the PNG preview captured in the
// browser (null when the canvas was tainted and none could be made).
export interface DesignSaveBody {
  canvasJson: CanvasJson;
  previewDataUrl: string | null;
}

// Reads a save request body; null if it carries no usable canvas.
export function parseDesignSaveBody(body: unknown): DesignSaveBody | null {
  if (!body || typeof body !== "object") return null;
  const parsed = body as { canvasJson?: unknown; previewDataUrl?: unknown };
  if (
    !parsed.canvasJson ||
    typeof parsed.canvasJson !== "object" ||
    Array.isArray(parsed.canvasJson)
  ) {
    return null;
  }
  return {
    canvasJson: parsed.canvasJson as CanvasJson,
    previewDataUrl:
      typeof parsed.previewDataUrl === "string" &&
      parsed.previewDataUrl.startsWith("data:image/png;base64,")
        ? parsed.previewDataUrl
        : null,
  };
}

// Best-effort: stores the preview picture of a saved design and returns its URL. A failure
// must not fail the save (the order still gets its design); the cart then shows the plain
// product photo.
export async function storeDesignPreview(
  designId: string,
  previewDataUrl: string | null,
  logLabel: string
): Promise<string | null> {
  if (!previewDataUrl) return null;
  try {
    return await saveDesignPreview(designId, previewDataUrl);
  } catch (err) {
    console.error(`[${logLabel}] preview upload failed:`, err);
    return null;
  }
}
