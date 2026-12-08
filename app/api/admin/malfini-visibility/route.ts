import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { getSoldCards, setProductsShown } from "@/lib/malfini/catalog";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

// Switches Malfini products on or off on the storefront: { codes: string[], shown: boolean }.
export async function PUT(req: NextRequest): Promise<NextResponse> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    codes?: unknown;
    shown?: unknown;
  } | null;
  const codes = body?.codes;
  if (
    !Array.isArray(codes) ||
    codes.length === 0 ||
    !codes.every((c): c is string => typeof c === "string") ||
    typeof body?.shown !== "boolean"
  ) {
    return NextResponse.json({ error: "Hibás kérés." }, { status: 400 });
  }

  // Only products we sell (designer config) can be switched on.
  const sold = new Set((await getSoldCards()).map((c) => c.code));
  const unknown = codes.filter((c) => !sold.has(c));
  if (unknown.length > 0) {
    return NextResponse.json(
      { error: `Nem választható termékkód: ${unknown.join(", ")}` },
      { status: 400 }
    );
  }

  try {
    await setProductsShown(Array.from(new Set(codes)), body.shown);
    revalidateStorefront();
    return NextResponse.json({ saved: codes.length, shown: body.shown });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
