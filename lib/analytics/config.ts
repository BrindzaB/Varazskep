// Tracking IDs from the environment. Missing or malformed → null, and everything that
// depends on it (script, events) does nothing: local dev runs without them.
//
// Validated because they are written into script URLs and tracker calls.

function readId(value: string | undefined, pattern: RegExp): string | null {
  const id = value?.trim();
  return id && pattern.test(id) ? id : null;
}

export const GA_MEASUREMENT_ID = readId(
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
  /^G-[A-Z0-9]+$/
);

export const META_PIXEL_ID = readId(
  process.env.NEXT_PUBLIC_META_PIXEL_ID,
  /^\d+$/
);
