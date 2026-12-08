import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { syncMalfiniCatalog } from "@/lib/malfini/sync";

// The admin's "Szinkronizálás most" button: the same sync the daily cron runs.
export const maxDuration = 300;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await syncMalfiniCatalog("admin");
  return NextResponse.json(result, { status: result.skipped ? 409 : 200 });
}
