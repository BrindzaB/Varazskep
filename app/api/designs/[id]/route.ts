import { NextRequest, NextResponse } from "next/server";
import {
  createDesign,
  getEditableDesignCanvas,
  updateDesign,
} from "@/lib/services/design";
import { parseDesignSaveBody, storeDesignPreview } from "@/lib/designer/designRequest";

// A design in the cart, reopened in the designer from the cart line. Design ids are
// unguessable cuids that only the customer's own cart holds.

// The canvas to load back into the designer. 404 when the design is gone, expired or
// already ordered — the designer then opens empty.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  try {
    const canvasJson = await getEditableDesignCanvas(params.id);
    if (!canvasJson) {
      return NextResponse.json({ error: "Design not found" }, { status: 404 });
    }
    return NextResponse.json({ canvasJson });
  } catch (err) {
    console.error("[GET /api/designs/[id]] failed:", err);
    return NextResponse.json({ error: "Failed to load design" }, { status: 500 });
  }
}

// Saves the edited design over the old one (canvas and preview file both replaced), so an
// edit stores nothing extra. A design that can no longer change (ordered meanwhile, or
// expired) is left as it is and the edit becomes a new design. The response names the id
// the cart line must carry from now on.
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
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
    const updated = await updateDesign(params.id, parsed.canvasJson);
    const id = updated ? params.id : (await createDesign(parsed.canvasJson)).id;
    const previewUrl = await storeDesignPreview(
      id,
      parsed.previewDataUrl,
      "PUT /api/designs/[id]"
    );
    return NextResponse.json({ id, previewUrl });
  } catch (err) {
    console.error("[PUT /api/designs/[id]] failed:", err);
    return NextResponse.json({ error: "Failed to save design" }, { status: 500 });
  }
}
