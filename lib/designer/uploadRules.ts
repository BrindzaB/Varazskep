// What the designer accepts as a customer image upload, shared by the browser (checks
// before uploading, builds the copies) and the upload-url route (checks again).
//
// The browser uploads straight to the designs bucket with signed URLs: a serverless
// function cannot accept a request body over ~4.5 MB, and a phone photo is often larger.
// Two files can go up per image:
// - the print file: the customer's original (or, if the photo is stored rotated with an
//   EXIF orientation tag, an upright re-encode of it), used for production;
// - the display copy: at most DISPLAY_MAX_SIDE px, what the canvas shows, so a 40 MB
//   photo does not slow the designer down.

export const UPLOAD_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const UPLOAD_MAX_BYTES = 25 * 1024 * 1024;
export const DISPLAY_MAX_SIDE = 2500;
// A display copy is at most DISPLAY_MAX_SIDE² px; JPEG/WebP at that size stays well
// under this. The route refuses anything larger, so the display slot cannot be used to
// store big files.
export const DISPLAY_MAX_BYTES = 6 * 1024 * 1024;
// iOS Safari cannot draw a canvas over ~16.7 MP. An upright re-encode of a larger rotated
// photo is scaled down to fit (still ~4700 px on the long side of a 4:3 photo).
export const MAX_CANVAS_PIXELS = 16_777_216;

export const UPLOAD_TYPE_ERROR = "Csak PNG, JPG vagy WebP kép tölthető fel.";
export const UPLOAD_SIZE_ERROR = "A kép mérete legfeljebb 25 MB lehet.";

// The object paths the upload-url route hands out: "uploads/<uuid>.<ext>" (print file) and
// "uploads/<uuid>-display.<ext>". Anything else in a saved design was not uploaded by us.
export const UPLOAD_PATH_PATTERN =
  /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(-display)?\.(png|jpg|webp)$/;

/** Upload check shared by the browser and the server. Null when the file is fine. */
export function uploadProblem(contentType: string, size: number): string | null {
  if (!(contentType in UPLOAD_TYPES)) return UPLOAD_TYPE_ERROR;
  if (!(size > 0) || size > UPLOAD_MAX_BYTES) return UPLOAD_SIZE_ERROR;
  return null;
}

/**
 * The EXIF orientation of a JPEG (1–8), read from the file's first bytes; 1 (upright)
 * when there is none or the file is not a JPEG. 5–8 mean the stored pixels are turned a
 * quarter: the picture's real width is the stored height.
 */
export function jpegOrientation(bytes: ArrayBuffer): number {
  const view = new DataView(bytes);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1;
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset);
    // Markers only; past the header the image data starts (SOS) — no EXIF from there.
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return 1;
    const length = view.getUint16(offset + 2);
    if (marker === 0xffe1) return exifOrientation(view, offset + 4, length - 2);
    offset += 2 + length;
  }
  return 1;
}

function exifOrientation(view: DataView, start: number, length: number): number {
  const end = Math.min(start + length, view.byteLength);
  // "Exif\0\0", then a TIFF header.
  if (start + 14 > end || view.getUint32(start) !== 0x45786966) return 1;
  const tiff = start + 6;
  const little = view.getUint16(tiff) === 0x4949;
  const u16 = (o: number) => view.getUint16(o, little);
  const u32 = (o: number) => view.getUint32(o, little);
  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > end) return 1;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > end) return 1;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

/** Fits w × h within a maximum side and a maximum pixel count, never enlarging. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
  maxPixels: number = Number.POSITIVE_INFINITY
): { width: number; height: number } {
  const scale = Math.min(
    1,
    maxSide / Math.max(width, height),
    Math.sqrt(maxPixels / (width * height))
  );
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
