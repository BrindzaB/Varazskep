import { NextRequest, NextResponse } from "next/server";
import { createDesignUploadUrls } from "@/lib/services/designUpload";
import { clientIp, isRateLimited } from "@/lib/rateLimit";
import {
  DISPLAY_MAX_BYTES,
  UPLOAD_TYPES,
  uploadProblem,
} from "@/lib/designer/uploadRules";

// Issues signed upload URLs for one customer image in the designer: the print file and,
// for a large image, its display copy (see lib/designer/uploadRules.ts). The browser then
// uploads straight to storage — a serverless function cannot take a body over ~4.5 MB.

interface FileInfo {
  contentType: string;
  size: number;
}

function fileInfo(value: unknown): FileInfo | null {
  if (!value || typeof value !== "object") return null;
  const { contentType, size } = value as Record<string, unknown>;
  return typeof contentType === "string" && typeof size === "number"
    ? { contentType, size }
    : null;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (await isRateLimited(`design-upload:${clientIp(req)}`, 60, 600)) {
    return NextResponse.json(
      { error: "Túl sok feltöltés. Kérjük, próbáld újra később." },
      { status: 429 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const print = fileInfo(body?.print);
  if (!print) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const problem = uploadProblem(print.contentType, print.size);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const display = body?.display == null ? null : fileInfo(body.display);
  if (
    body?.display != null &&
    (!display ||
      !(display.contentType in UPLOAD_TYPES) ||
      !(display.size > 0) ||
      display.size > DISPLAY_MAX_BYTES)
  ) {
    return NextResponse.json({ error: "Invalid display copy" }, { status: 400 });
  }

  try {
    const urls = await createDesignUploadUrls(
      UPLOAD_TYPES[print.contentType],
      display ? UPLOAD_TYPES[display.contentType] : null
    );
    return NextResponse.json(urls);
  } catch (err) {
    console.error("[designs] upload URL failed:", err);
    return NextResponse.json(
      { error: "A feltöltés most nem sikerült. Kérjük, próbáld újra." },
      { status: 500 }
    );
  }
}
