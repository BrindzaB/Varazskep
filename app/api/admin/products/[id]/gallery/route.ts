import { NextRequest, NextResponse } from "next/server";
import { setProductGallery, validateGalleryInput } from "@/lib/services/product";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

// Replaces the product's gallery (extra product-page photos) with the given ordered list.
// The images themselves are uploaded first through /api/admin/products/upload.
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } },
): Promise<NextResponse> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = validateGalleryInput(await req.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await setProductGallery(params.id, parsed.value);
    revalidateStorefront();
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("Record to update not found")) {
      return NextResponse.json({ error: "A termék nem található." }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
