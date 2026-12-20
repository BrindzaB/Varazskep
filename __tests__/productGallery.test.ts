import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/db", () => ({ prisma: {} }));

import { GALLERY_MAX_IMAGES, validateGalleryInput } from "@/lib/services/product";

describe("validateGalleryInput", () => {
  it("accepts https URLs and site images, in order, without duplicates", () => {
    const result = validateGalleryInput({
      images: ["https://x.supabase.co/a.jpg", " /images/b.jpg ", "https://x.supabase.co/a.jpg"],
    });
    expect(result).toEqual({ ok: true, value: ["https://x.supabase.co/a.jpg", "/images/b.jpg"] });
  });

  it("accepts an empty gallery", () => {
    expect(validateGalleryInput({ images: [] })).toEqual({ ok: true, value: [] });
  });

  it("refuses a missing list, other schemes and non-strings", () => {
    expect(validateGalleryInput(null).ok).toBe(false);
    expect(validateGalleryInput({ images: "https://x/a.jpg" }).ok).toBe(false);
    expect(validateGalleryInput({ images: ["http://x/a.jpg"] })).toEqual({
      ok: false,
      error: "Érvénytelen kép URL.",
    });
    expect(validateGalleryInput({ images: ["javascript:alert(1)"] }).ok).toBe(false);
    expect(validateGalleryInput({ images: [42] }).ok).toBe(false);
  });

  it("refuses more than the maximum", () => {
    const images = Array.from({ length: GALLERY_MAX_IMAGES + 1 }, (_, i) => `https://x/${i}.jpg`);
    expect(validateGalleryInput({ images })).toEqual({
      ok: false,
      error: `Legfeljebb ${GALLERY_MAX_IMAGES} galériakép lehet.`,
    });
  });
});
