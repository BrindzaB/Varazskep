import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { getProductCategories } from "@/lib/services/product";
import {
  deleteLandingPage,
  getLandingPageById,
  isLandingSlugTaken,
  updateLandingPage,
} from "@/lib/services/landingPages";
import { validateLandingPageInput } from "@/lib/landingPages";
import { revalidateLandingPages } from "@/lib/landingPagesRevalidate";

async function requireAdmin(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  return Boolean(token && (await verifyAdminToken(token)));
}

interface Ctx {
  params: { id: string };
}

// Saves an SEO landing page.
export async function PUT(req: NextRequest, { params }: Ctx): Promise<NextResponse> {
  if (!(await requireAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await getLandingPageById(params.id);
  if (!existing) return NextResponse.json({ error: "Nincs ilyen termékoldal." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const result = validateLandingPageInput(body, await getProductCategories());
  if (!result.ok || !result.value) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  if (await isLandingSlugTaken(result.value.slug, params.id)) {
    return NextResponse.json(
      { error: `A(z) „${result.value.slug}” URL-en már van termékoldal.` },
      { status: 409 },
    );
  }

  try {
    const page = await updateLandingPage(params.id, result.value);
    revalidateLandingPages(page.slug, existing.slug);
    return NextResponse.json(page);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Deletes an SEO landing page.
export async function DELETE(req: NextRequest, { params }: Ctx): Promise<NextResponse> {
  if (!(await requireAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await getLandingPageById(params.id);
  if (!existing) return NextResponse.json({ error: "Nincs ilyen termékoldal." }, { status: 404 });

  try {
    await deleteLandingPage(params.id);
    revalidateLandingPages(existing.slug);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
