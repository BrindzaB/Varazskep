import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { notifyPersonalPickupReady } from "@/lib/services/pickup";

// Sends the "ready to collect at the shop" email for a personal-pickup order (admin action,
// when the product is ready). Personal pickup has no courier, so nothing else triggers it.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  // Verify admin token — API routes are not covered by the middleware matcher.
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await notifyPersonalPickupReady(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[admin/pickup-ready] failed:", err);
    const message =
      err instanceof Error ? err.message : "Nem sikerült elküldeni az értesítést.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
