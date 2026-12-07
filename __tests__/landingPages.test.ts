import { describe, expect, it } from "vitest";
import { parseFaq, parseIntro, validateLandingPageInput } from "@/lib/landingPages";

const valid = {
  slug: "egyedi-polo",
  active: true,
  position: 1,
  categoryKind: "malfini",
  category: "t-shirts",
  gender: null,
  heading: "Egyedi póló",
  metaTitle: "Egyedi póló nyomtatás – Varázskép",
  metaDescription: "Tervezz egyedi pólót.",
  intro: "Első bekezdés.",
  faq: [{ question: "Kérdés?", answer: "Válasz." }],
  orderFormCta: false,
};

const LOCAL = ["Bögrék", "Párnák"];

describe("validateLandingPageInput", () => {
  it("accepts a valid page and normalises it", () => {
    const r = validateLandingPageInput(
      { ...valid, slug: " Egyedi-Polo ", heading: "  Egyedi póló  " },
      LOCAL,
    );
    expect(r.ok).toBe(true);
    expect(r.value?.slug).toBe("egyedi-polo");
    expect(r.value?.heading).toBe("Egyedi póló");
  });

  it("refuses slugs with accents, spaces or reserved names", () => {
    for (const slug of ["egyedi-póló", "egyedi polo", "-polo", "polo-", "products", "admin", ""]) {
      expect(validateLandingPageInput({ ...valid, slug }, LOCAL).ok).toBe(false);
    }
  });

  it("accepts an https or site-path picture and refuses anything else", () => {
    const ok = (heroImageUrl: unknown) =>
      validateLandingPageInput({ ...valid, heroImageUrl }, LOCAL);
    expect(ok(undefined).value?.heroImageUrl).toBeNull();
    expect(ok("  ").value?.heroImageUrl).toBeNull();
    expect(ok("/images/Termekek_polo.jpg").value?.heroImageUrl).toBe("/images/Termekek_polo.jpg");
    expect(ok("https://x.supabase.co/a.jpg").ok).toBe(true);
    for (const bad of ["http://x.hu/a.jpg", "//evil.hu/a.jpg", "javascript:alert(1)", "kep.jpg", "/a b.jpg"]) {
      expect(ok(bad).ok).toBe(false);
    }
  });

  it("checks the category against its kind", () => {
    expect(validateLandingPageInput({ ...valid, category: "nincs" }, LOCAL).ok).toBe(false);
    expect(
      validateLandingPageInput({ ...valid, categoryKind: "local", category: "Bögrék" }, LOCAL).ok,
    ).toBe(true);
    expect(
      validateLandingPageInput({ ...valid, categoryKind: "local", category: "Pólók" }, LOCAL).ok,
    ).toBe(false);
  });

  it("allows a gender only for clothing", () => {
    expect(validateLandingPageInput({ ...valid, gender: "Női" }, LOCAL).value?.gender).toBe("Női");
    expect(validateLandingPageInput({ ...valid, gender: "Kutya" }, LOCAL).ok).toBe(false);
    expect(
      validateLandingPageInput(
        { ...valid, categoryKind: "local", category: "Bögrék", gender: "Női" },
        LOCAL,
      ).ok,
    ).toBe(false);
    expect(validateLandingPageInput({ ...valid, gender: "" }, LOCAL).value?.gender).toBeNull();
  });

  it("requires the texts", () => {
    for (const field of ["heading", "metaTitle", "metaDescription", "intro"]) {
      expect(validateLandingPageInput({ ...valid, [field]: "  " }, LOCAL).ok).toBe(false);
    }
  });

  it("drops empty FAQ rows and refuses half-filled ones", () => {
    const r = validateLandingPageInput(
      { ...valid, faq: [{ question: "", answer: "" }, { question: "K?", answer: "V." }] },
      LOCAL,
    );
    expect(r.value?.faq).toEqual([{ question: "K?", answer: "V." }]);
    expect(
      validateLandingPageInput({ ...valid, faq: [{ question: "K?", answer: "" }] }, LOCAL).ok,
    ).toBe(false);
  });
});

describe("parseIntro", () => {
  it("splits paragraphs on blank lines and reads ## subheadings", () => {
    expect(parseIntro("Első\nsor.\r\n\r\n## Alcím\n\nMásodik.")).toEqual([
      { type: "paragraph", text: "Első sor." },
      { type: "heading", text: "Alcím" },
      { type: "paragraph", text: "Második." },
    ]);
  });
});

describe("parseFaq", () => {
  it("keeps only complete items", () => {
    expect(parseFaq([{ question: "K", answer: "V" }, { question: "K2" }, null, "x"])).toEqual([
      { question: "K", answer: "V" },
    ]);
    expect(parseFaq("nem tömb")).toEqual([]);
  });
});
