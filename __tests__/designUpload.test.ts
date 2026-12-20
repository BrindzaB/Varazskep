import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/rateLimit", () => ({
  isRateLimited: vi.fn(async () => false),
  clientIp: () => "127.0.0.1",
}));
vi.mock("@/lib/services/designUpload", () => ({
  createDesignUploadUrls: vi.fn(async (printExt: string, displayExt: string | null) => ({
    print: { path: `uploads/x.${printExt}`, signedUrl: "https://s/print", publicUrl: "https://p/print" },
    display: displayExt
      ? { path: `uploads/x-display.${displayExt}`, signedUrl: "https://s/d", publicUrl: "https://p/d" }
      : null,
  })),
}));

import { POST } from "@/app/api/designs/upload-url/route";
import { createDesignUploadUrls } from "@/lib/services/designUpload";
import { isRateLimited } from "@/lib/rateLimit";
import {
  DISPLAY_MAX_BYTES,
  UPLOAD_MAX_BYTES,
  UPLOAD_PATH_PATTERN,
  UPLOAD_SIZE_ERROR,
  UPLOAD_TYPE_ERROR,
  fitWithin,
  jpegOrientation,
  uploadProblem,
} from "@/lib/designer/uploadRules";

// ── uploadRules ──────────────────────────────────────────────────────────────

// A JPEG header: SOI, an optional APP0, an APP1 Exif block with one IFD entry, then SOS.
function jpegWithOrientation(
  orientation: number | null,
  opts: { littleEndian?: boolean; app0?: boolean } = {}
): ArrayBuffer {
  const bytes: number[] = [0xff, 0xd8];
  if (opts.app0) bytes.push(0xff, 0xe0, 0x00, 0x06, 0x4a, 0x46, 0x49, 0x46);
  if (orientation !== null) {
    const le = opts.littleEndian ?? false;
    const u16 = (n: number) => (le ? [n & 0xff, n >> 8] : [n >> 8, n & 0xff]);
    const u32 = (n: number) =>
      le
        ? [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, n >>> 24]
        : [n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
    const tiff = [
      ...(le ? [0x49, 0x49] : [0x4d, 0x4d]),
      ...u16(42),
      ...u32(8), // IFD0 right after the header
      ...u16(1), // one entry
      ...u16(0x0112), // Orientation
      ...u16(3), // SHORT
      ...u32(1),
      ...u16(orientation),
      0,
      0,
      ...u32(0), // no next IFD
    ];
    const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    const length = payload.length + 2;
    bytes.push(0xff, 0xe1, length >> 8, length & 0xff, ...payload);
  }
  bytes.push(0xff, 0xda, 0x00, 0x02);
  return new Uint8Array(bytes).buffer;
}

describe("jpegOrientation", () => {
  it("reads the tag in big- and little-endian EXIF", () => {
    expect(jpegOrientation(jpegWithOrientation(6))).toBe(6);
    expect(jpegOrientation(jpegWithOrientation(8, { littleEndian: true }))).toBe(8);
  });

  it("finds the EXIF block after an APP0 (JFIF) segment", () => {
    expect(jpegOrientation(jpegWithOrientation(3, { app0: true }))).toBe(3);
  });

  it("is 1 for no EXIF, an out-of-range value, a non-JPEG or a cut-off file", () => {
    expect(jpegOrientation(jpegWithOrientation(null))).toBe(1);
    expect(jpegOrientation(jpegWithOrientation(9))).toBe(1);
    expect(jpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBe(1);
    expect(jpegOrientation(jpegWithOrientation(6).slice(0, 12))).toBe(1);
    expect(jpegOrientation(new ArrayBuffer(0))).toBe(1);
  });
});

describe("fitWithin", () => {
  it("scales the long side down to the maximum, keeping the ratio", () => {
    expect(fitWithin(4032, 3024, 2500)).toEqual({ width: 2500, height: 1875 });
  });

  it("never enlarges", () => {
    expect(fitWithin(800, 600, 2500)).toEqual({ width: 800, height: 600 });
  });

  it("keeps a 48 MP photo under the pixel cap", () => {
    const size = fitWithin(8064, 6048, Number.POSITIVE_INFINITY, 16_777_216);
    expect(size.width * size.height).toBeLessThanOrEqual(16_777_216 + 8064);
    expect(size.width / size.height).toBeCloseTo(4 / 3, 2);
  });
});

describe("uploadProblem", () => {
  it("accepts PNG, JPG and WebP up to 25 MB", () => {
    expect(uploadProblem("image/jpeg", UPLOAD_MAX_BYTES)).toBeNull();
    expect(uploadProblem("image/png", 1)).toBeNull();
    expect(uploadProblem("image/webp", 1)).toBeNull();
  });

  it("refuses other types, empty and oversized files", () => {
    expect(uploadProblem("image/heic", 1)).toBe(UPLOAD_TYPE_ERROR);
    expect(uploadProblem("image/svg+xml", 1)).toBe(UPLOAD_TYPE_ERROR);
    expect(uploadProblem("image/jpeg", 0)).toBe(UPLOAD_SIZE_ERROR);
    expect(uploadProblem("image/jpeg", UPLOAD_MAX_BYTES + 1)).toBe(UPLOAD_SIZE_ERROR);
  });
});

describe("UPLOAD_PATH_PATTERN", () => {
  const id = "3f2b6c1e-9a7d-4c2e-8b1f-0a9d8c7b6e5f";
  it("matches the print file and display copy paths", () => {
    expect(UPLOAD_PATH_PATTERN.test(`uploads/${id}.jpg`)).toBe(true);
    expect(UPLOAD_PATH_PATTERN.test(`uploads/${id}-display.webp`)).toBe(true);
  });
  it("refuses anything else", () => {
    expect(UPLOAD_PATH_PATTERN.test(`uploads/${id}.svg`)).toBe(false);
    expect(UPLOAD_PATH_PATTERN.test(`uploads/../${id}.jpg`)).toBe(false);
    expect(UPLOAD_PATH_PATTERN.test(`previews/${id}.png`)).toBe(false);
  });
});

// ── POST /api/designs/upload-url ─────────────────────────────────────────────

function request(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/designs/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/designs/upload-url", () => {
  beforeEach(() => vi.clearAllMocks());

  it("issues a print slot only for a small image", async () => {
    const res = await POST(request({ print: { contentType: "image/png", size: 1000 }, display: null }));
    expect(res.status).toBe(200);
    expect(createDesignUploadUrls).toHaveBeenCalledWith("png", null);
    const data = await res.json();
    expect(data.print.signedUrl).toBe("https://s/print");
    expect(data.display).toBeNull();
  });

  it("issues a display slot too for a large image", async () => {
    const res = await POST(
      request({
        print: { contentType: "image/jpeg", size: 20_000_000 },
        display: { contentType: "image/jpeg", size: 900_000 },
      })
    );
    expect(res.status).toBe(200);
    expect(createDesignUploadUrls).toHaveBeenCalledWith("jpg", "jpg");
  });

  it("refuses a print file over 25 MB or of another type, in Hungarian", async () => {
    const big = await POST(request({ print: { contentType: "image/jpeg", size: UPLOAD_MAX_BYTES + 1 } }));
    expect(big.status).toBe(400);
    expect((await big.json()).error).toBe(UPLOAD_SIZE_ERROR);
    const heic = await POST(request({ print: { contentType: "image/heic", size: 10 } }));
    expect((await heic.json()).error).toBe(UPLOAD_TYPE_ERROR);
    expect(createDesignUploadUrls).not.toHaveBeenCalled();
  });

  it("refuses a display copy that is too large or not an image type", async () => {
    const print = { contentType: "image/jpeg", size: 1000 };
    for (const display of [
      { contentType: "image/jpeg", size: DISPLAY_MAX_BYTES + 1 },
      { contentType: "application/pdf", size: 10 },
      { contentType: "image/jpeg" },
    ]) {
      const res = await POST(request({ print, display }));
      expect(res.status).toBe(400);
    }
    expect(createDesignUploadUrls).not.toHaveBeenCalled();
  });

  it("refuses a malformed body", async () => {
    expect((await POST(request({}))).status).toBe(400);
    expect((await POST(request({ print: { contentType: "image/jpeg" } }))).status).toBe(400);
  });

  it("answers 429 when rate-limited, before issuing anything", async () => {
    vi.mocked(isRateLimited).mockResolvedValueOnce(true);
    const res = await POST(request({ print: { contentType: "image/jpeg", size: 1000 } }));
    expect(res.status).toBe(429);
    expect(createDesignUploadUrls).not.toHaveBeenCalled();
  });

  it("answers 500 in Hungarian when storage fails", async () => {
    vi.mocked(createDesignUploadUrls).mockRejectedValueOnce(new Error("storage down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await POST(request({ print: { contentType: "image/jpeg", size: 1000 } }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/feltöltés/);
  });
});
