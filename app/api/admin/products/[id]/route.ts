import { NextRequest, NextResponse } from "next/server";
import {
  updateProduct,
  toggleProductActive,
  hasQuotePricedVariant,
  deleteProduct,
} from "@/lib/services/product";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import type { ProductInput } from "@/lib/services/product";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
): Promise<NextResponse> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as Partial<ProductInput> & { toggleActive?: boolean };

  try {
    // Simple toggle — only flips the active flag
    if (body.toggleActive !== undefined) {
      const updated = await toggleProductActive(params.id, body.toggleActive);
      revalidateStorefront();
      return NextResponse.json(updated);
    }

    // Full update
    if (!body.name?.trim() || !body.slug?.trim()) {
      return NextResponse.json({ error: "Name and slug are required" }, { status: 400 });
    }

    // A 0 Ft variant would be sold for nothing once the product reaches the webshop.
    if (body.orderFormOnly !== true && (await hasQuotePricedVariant(params.id))) {
      return NextResponse.json(
        {
          error:
            "A terméknek van 0 Ft-os (árajánlat alapján) változata, ezért csak megrendelő lapos maradhat. Előbb adj meg árat minden változatnak.",
        },
        { status: 400 }
      );
    }

    const updated = await updateProduct(params.id, {
      name: body.name.trim(),
      slug: body.slug.trim(),
      description: body.description?.trim() ?? "",
      imageUrl: body.imageUrl?.trim() ?? "",
      category: body.category?.trim() || null,
      mockupType: body.mockupType || null,
      active: body.active ?? true,
      orderFormOnly: body.orderFormOnly === true,
    });
    revalidateStorefront();
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: "Ez a slug már foglalt" }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
): Promise<NextResponse> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await deleteProduct(params.id);
    revalidateStorefront();
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
