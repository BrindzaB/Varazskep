import { NextRequest, NextResponse } from "next/server";
import { syncMalfiniCatalog } from "@/lib/malfini/sync";

// Daily Malfini catalogue, price and stock sync (vercel.json crons). A full run takes
// ~30-60 s; 300 s is the Hobby plan maximum with Fluid compute.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET>. Without the secret the
  // endpoint is open only outside production (local testing).
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  }

  const result = await syncMalfiniCatalog("cron");
  return NextResponse.json(result, { status: result.ok || result.skipped ? 200 : 500 });
}
