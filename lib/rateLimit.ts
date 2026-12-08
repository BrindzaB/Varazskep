import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Fixed-window rate limit kept in Postgres (RateLimitWindow): true once `key` has been
 * hit more than `limit` times within `windowSeconds`. One atomic upsert per call, so
 * parallel requests cannot both slip under the limit.
 */
export async function isRateLimited(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<boolean> {
  // expiresAt is a UTC timestamp without time zone, as Prisma writes DateTime columns.
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitWindow" ("key", "count", "expiresAt")
    VALUES (
      ${key},
      1,
      (now() AT TIME ZONE 'UTC') + ${windowSeconds} * interval '1 second'
    )
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitWindow"."expiresAt" < (now() AT TIME ZONE 'UTC') THEN 1
        ELSE "RateLimitWindow"."count" + 1
      END,
      "expiresAt" = CASE
        WHEN "RateLimitWindow"."expiresAt" < (now() AT TIME ZONE 'UTC')
          THEN EXCLUDED."expiresAt"
        ELSE "RateLimitWindow"."expiresAt"
      END
    RETURNING "count"`;

  // Expired windows are only dead weight; sweep them now and then.
  if (Math.random() < 0.02) {
    await prisma.rateLimitWindow
      .deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86_400_000) } } })
      .catch((err) => console.error("[rateLimit] sweep failed:", err));
  }

  return Number(rows[0]?.count ?? 0) > limit;
}

/** The client IP as reported by the Vercel edge (first x-forwarded-for hop). */
export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.ip ||
    "unknown"
  );
}
