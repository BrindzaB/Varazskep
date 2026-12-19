import { NextRequest, NextResponse } from "next/server";
import { verifyAdminToken, COOKIE_NAME } from "@/lib/auth/jwt";
import { getCustomerAggregation } from "@/lib/services/customer";
import { customersToCsv } from "@/lib/customers/csv";

export const dynamic = "force-dynamic";

// Downloads the customer list as CSV (Admin → Vásárlók). Contains personal data.
export async function GET(req: NextRequest): Promise<NextResponse> {
  // Verify admin token — API routes are not covered by middleware matcher.
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { customers } = await getCustomerAggregation();
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(customersToCsv(customers), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vasarlok-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
