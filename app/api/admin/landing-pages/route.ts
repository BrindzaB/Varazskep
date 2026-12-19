import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { getProductCategories } from "@/lib/services/product";
import { createLandingPage, isLandingSlugTaken } from "@/lib/services/landingPages";
import { validateLandingPageInput } from "@/lib/landingPages";
import { revalidateLandingPages } from "@/lib/landingPagesRevalidate";

async function requireAdmin(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  return Boolean(token && (await verifyAdminToken(token)));
}

// Creates an SEO landing page (Termékoldalak admin).
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await requireAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const result = validateLandingPageInput(body, await getProductCategories());
  if (!result.ok || !result.value) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  if (await isLandingSlugTaken(result.value.slug)) {
    return NextResponse.json(
      { error: `A(z) „${result.value.slug}” URL-en már van termékoldal.` },
      { status: 409 },
    );
  }

  try {
    const page = await createLandingPage(result.value);
    revalidateLandingPages(page.slug);
    return NextResponse.json(page, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
