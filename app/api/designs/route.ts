import { NextRequest, NextResponse } from "next/server";
import { createDesign } from "@/lib/services/design";
import { parseDesignSaveBody, storeDesignPreview } from "@/lib/designer/designRequest";

// Saves a new design at add-to-cart.
export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseDesignSaveBody(body);
  if (!parsed) {
    return NextResponse.json({ error: "Missing or invalid canvasJson" }, { status: 400 });
  }

  try {
    const design = await createDesign(parsed.canvasJson);
    const previewUrl = await storeDesignPreview(
      design.id,
      parsed.previewDataUrl,
      "POST /api/designs"
    );
    return NextResponse.json({ id: design.id, previewUrl });
  } catch (err) {
    console.error("[POST /api/designs] createDesign failed:", err);
    return NextResponse.json({ error: "Failed to save design" }, { status: 500 });
  }
}
