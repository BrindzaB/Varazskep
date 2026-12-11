import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  headingParts,
  parseFaq,
  parseHeroImages,
  parseIntro,
  plainHeading,
  RESERVED_SLUGS,
  validateLandingPageInput,
} from "@/lib/landingPages";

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
  heroImages: [],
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

  // A landing page at the same first path segment as a real route would be shadowed by
  // it, so every top-level route folder must be reserved — including ones added later.
  it("reserves every top-level route of the app", () => {
    const routeDirs = (dir: string) =>
      readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !/^[([]/.test(e.name))
        .map((e) => e.name);
    const app = join(__dirname, "..", "app");
    for (const route of [...routeDirs(app), ...routeDirs(join(app, "(shop)"))]) {
      expect(RESERVED_SLUGS.has(route), `"${route}" missing from RESERVED_SLUGS`).toBe(true);
    }
  });

  it("accepts up to 3 https or site-path pictures with optional captions", () => {
    const img = (url: unknown, caption: unknown = null) => ({ url, caption });
    const run = (heroImages: unknown) => validateLandingPageInput({ ...valid, heroImages }, LOCAL);
    expect(run(undefined).value?.heroImages).toEqual([]);
    expect(run([img(" /images/Termekek_polo.jpg ", "  Saját grafikával ")]).value?.heroImages).toEqual([
      { url: "/images/Termekek_polo.jpg", caption: "Saját grafikával" },
    ]);
    expect(run([img("https://x.supabase.co/a.jpg", "")]).value?.heroImages).toEqual([
      { url: "https://x.supabase.co/a.jpg", caption: null },
    ]);
    for (const bad of ["http://x.hu/a.jpg", "//evil.hu/a.jpg", "javascript:alert(1)", "kep.jpg", "/a b.jpg", ""]) {
      expect(run([img(bad)]).ok).toBe(false);
    }
    expect(run([img("/a.jpg", "x".repeat(61))]).ok).toBe(false);
    expect(run(Array.from({ length: 4 }, () => img("/a.jpg"))).ok).toBe(false);
    expect(run(Array.from({ length: 3 }, () => img("/a.jpg"))).ok).toBe(true);
  });

  it("allows one *highlighted* part in the heading", () => {
    const run = (heading: string) => validateLandingPageInput({ ...valid, heading }, LOCAL).ok;
    expect(run("Egyedi *póló* saját mintával")).toBe(true);
    expect(run("Egyedi póló")).toBe(true);
    for (const bad of ["Egyedi *póló", "**", "*a* és *b*", "a ** b"]) expect(run(bad)).toBe(false);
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

describe("heading helpers", () => {
  it("splits and strips the highlight", () => {
    expect(headingParts("Egyedi *póló* saját mintával")).toEqual({
      before: "Egyedi ",
      highlight: "póló",
      after: " saját mintával",
    });
    expect(headingParts("Egyedi póló")).toEqual({ before: "Egyedi póló", highlight: "", after: "" });
    expect(plainHeading("*Céges* póló")).toBe("Céges póló");
    expect(plainHeading("Egyedi póló")).toBe("Egyedi póló");
  });
});

describe("parseIntro", () => {
  it("reads a lead, ## sections, bullets, numbered steps and Kulcsszó: prefixes", () => {
    const intro = [
      "Első",
      "sor.",
      "",
      "## Mit kapsz",
      "- Felirat: név vagy idézet",
      "- Sima pont",
      "",
      "## Így működik",
      "1. Tervezd meg: a Tervezőben",
      "2) Rendeld meg",
      "Zárszó.",
    ].join("\r\n");
    expect(parseIntro(intro)).toEqual({
      lead: "Első sor.",
      sections: [
        {
          title: "Mit kapsz",
          blocks: [
            {
              type: "bullets",
              items: [
                { strong: "Felirat", text: "név vagy idézet" },
                { strong: null, text: "Sima pont" },
              ],
            },
          ],
        },
        {
          title: "Így működik",
          blocks: [
            {
              type: "steps",
              items: [
                { strong: "Tervezd meg", text: "a Tervezőben" },
                { strong: null, text: "Rendeld meg" },
              ],
            },
            { type: "paragraph", text: "Zárszó." },
          ],
        },
      ],
    });
  });

  it("has no lead when the text starts with a list or a section", () => {
    expect(parseIntro("- Pont").lead).toBeNull();
    expect(parseIntro("## Cím\n\nSzöveg.")).toEqual({
      lead: null,
      sections: [{ title: "Cím", blocks: [{ type: "paragraph", text: "Szöveg." }] }],
    });
  });
});

describe("parseHeroImages", () => {
  it("drops unusable entries and caps at 3", () => {
    expect(
      parseHeroImages([{ url: "/a.jpg", caption: "" }, { url: "//x" }, null, { caption: "c" }]),
    ).toEqual([{ url: "/a.jpg", caption: null }]);
    expect(parseHeroImages(Array.from({ length: 6 }, () => ({ url: "/a.jpg" })))).toHaveLength(3);
    expect(parseHeroImages("x")).toEqual([]);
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
