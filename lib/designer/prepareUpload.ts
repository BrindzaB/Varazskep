// Browser only: turns a picked image into the files the designer uploads (see
// uploadRules.ts) — the print file and, for a large image, a display copy for the canvas.

import {
  DISPLAY_MAX_SIDE,
  MAX_CANVAS_PIXELS,
  fitWithin,
  jpegOrientation,
  uploadProblem,
} from "./uploadRules";

export interface PreparedUpload {
  // Uploaded as the print file: the original, or an upright re-encode of a photo stored
  // rotated (EXIF orientation), so production never has to interpret the tag.
  print: Blob;
  // The canvas copy, at most DISPLAY_MAX_SIDE px; null when the print file is small enough
  // to show as it is.
  display: Blob | null;
  // The print file's upright pixel size: what the print quality is measured against.
  width: number;
  height: number;
}

/** The problem as the customer should read it; any other error means a broken file. */
export class UploadError extends Error {}

export async function prepareUpload(file: File): Promise<PreparedUpload> {
  const problem = uploadProblem(file.type, file.size);
  if (problem) throw new UploadError(problem);

  // The EXIF block sits in the first few KB of a JPEG.
  const orientation =
    file.type === "image/jpeg" ? jpegOrientation(await file.slice(0, 256 * 1024).arrayBuffer()) : 1;

  // An <img> applies the EXIF orientation (every current browser does, by default), so
  // its natural size and what drawImage paints are the upright picture.
  const img = await loadImage(file);
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  if (!width || !height) throw new UploadError("A kép nem olvasható. Próbálj meg egy másik fájlt.");

  let print: Blob = file;
  let printSize = { width, height };
  if (orientation !== 1) {
    printSize = fitWithin(width, height, Number.POSITIVE_INFINITY, MAX_CANVAS_PIXELS);
    print = await encode(img, printSize, "image/jpeg", 0.92);
  }

  // PNG may be transparent (a logo): its copy is WebP, which keeps the alpha channel
  // (a browser that cannot write WebP gives PNG). A photo's copy is JPEG.
  const display =
    Math.max(width, height) > DISPLAY_MAX_SIDE
      ? await encode(
          img,
          fitWithin(width, height, DISPLAY_MAX_SIDE),
          file.type === "image/jpeg" ? "image/jpeg" : "image/webp",
          0.88
        )
      : null;

  return { print, display, width: printSize.width, height: printSize.height };
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new UploadError("A kép nem olvasható. Próbálj meg egy másik fájlt.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function encode(
  img: HTMLImageElement,
  size: { width: number; height: number },
  type: string,
  quality: number
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("2D canvas unavailable"));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, size.width, size.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        canvas.width = 0;
        canvas.height = 0;
        if (blob) resolve(blob);
        else reject(new Error("Image encoding failed"));
      },
      type,
      quality
    );
  });
}
