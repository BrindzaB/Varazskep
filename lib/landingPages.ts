// SEO landing pages (e.g. /egyedi-polo): shared types, admin input validation, and the
// plain-text format of the intro. Pure functions, so they are unit-tested and usable on
// both the server and in the admin form.

import { MALFINI_CATEGORY_LABELS } from "@/lib/malfini/categoryConfig";
import type { GenderFilter } from "@/lib/shop/gender";

export type LandingCategoryKind = "malfini" | "local";
export type LandingGender = Exclude<GenderFilter, "Összes">;

export const LANDING_GENDERS: LandingGender[] = ["Férfi", "Női", "Gyerek"];

export interface LandingFaqItem {
  question: string;
  answer: string;
}

export interface LandingPageInput {
  slug: string;
  active: boolean;
  position: number;
  categoryKind: LandingCategoryKind;
  category: string;
  gender: LandingGender | null;
  heading: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  // Large picture beside the intro: an uploaded https:// URL or a /images/... path. null = none.
  heroImageUrl: string | null;
  faq: LandingFaqItem[];
  orderFormCta: boolean;
}

// Field limits. Google shows ~60 characters of a title and ~155 of a description; the
// admin form warns past those, the server only rejects clearly broken input.
export const LANDING_LIMITS = {
  slug: 80,
  heading: 120,
  metaTitle: 120,
  metaDescription: 300,
  intro: 10000,
  heroImageUrl: 1000,
  faqItems: 20,
  question: 300,
  answer: 2000,
  titleHint: 60,
  descriptionHint: 155,
} as const;

// First path segments the site already uses. A landing page there would be shadowed by
// the existing route (or shadow a future one), so these slugs are refused.
export const RESERVED_SLUGS = new Set([
  "admin", "api", "cart", "checkout", "contact", "designer", "megrendelo-lap", "order",
  "products", "rendeles", "sitemap.xml", "robots.txt", "favicon.ico", "opengraph-image",
  "mugs", "images", "_next",
]);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ValidationResult {
  ok: boolean;
  value?: LandingPageInput;
  error?: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * Validates and normalises the admin form's JSON. localCategories: the Product.category
 * values in use (a "local" page must point at one of them).
 */
export function validateLandingPageInput(
  raw: unknown,
  localCategories: string[],
): ValidationResult {
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "Hibás kérés." };
  const r = raw as Record<string, unknown>;
  const fail = (error: string): ValidationResult => ({ ok: false, error });

  const slug = str(r.slug).toLowerCase();
  if (!slug) return fail("Az URL megadása kötelező.");
  if (slug.length > LANDING_LIMITS.slug) return fail("Az URL túl hosszú.");
  if (!SLUG_RE.test(slug))
    return fail("Az URL csak kisbetűt, számot és kötőjelet tartalmazhat (ékezet nélkül), pl. egyedi-polo.");
  if (RESERVED_SLUGS.has(slug)) return fail(`A(z) „${slug}” URL már foglalt az oldalon.`);

  const categoryKind = r.categoryKind;
  if (categoryKind !== "malfini" && categoryKind !== "local") return fail("Válassz kategóriát.");
  const category = str(r.category);
  if (categoryKind === "malfini" && !(category in MALFINI_CATEGORY_LABELS))
    return fail("Ismeretlen ruházati kategória.");
  if (categoryKind === "local" && !localCategories.includes(category))
    return fail("Ismeretlen termékkategória.");

  let gender: LandingGender | null = null;
  if (r.gender !== null && r.gender !== undefined && r.gender !== "") {
    if (!LANDING_GENDERS.includes(r.gender as LandingGender)) return fail("Ismeretlen nem.");
    if (categoryKind !== "malfini") return fail("Nem szerinti szűrés csak ruházatnál lehet.");
    gender = r.gender as LandingGender;
  }

  const heading = str(r.heading);
  const metaTitle = str(r.metaTitle);
  const metaDescription = str(r.metaDescription);
  const intro = typeof r.intro === "string" ? r.intro.replace(/\r\n/g, "\n").trim() : "";
  if (!heading) return fail("A főcím (H1) megadása kötelező.");
  if (heading.length > LANDING_LIMITS.heading) return fail("A főcím túl hosszú.");
  if (!metaTitle) return fail("A keresőben megjelenő cím megadása kötelező.");
  if (metaTitle.length > LANDING_LIMITS.metaTitle) return fail("A keresőben megjelenő cím túl hosszú.");
  if (!metaDescription) return fail("A keresőben megjelenő leírás megadása kötelező.");
  if (metaDescription.length > LANDING_LIMITS.metaDescription)
    return fail("A keresőben megjelenő leírás túl hosszú.");
  if (!intro) return fail("A bevezető szöveg megadása kötelező.");
  if (intro.length > LANDING_LIMITS.intro) return fail("A bevezető szöveg túl hosszú.");

  const heroImageUrl = str(r.heroImageUrl) || null;
  if (heroImageUrl) {
    if (heroImageUrl.length > LANDING_LIMITS.heroImageUrl) return fail("A kép címe túl hosszú.");
    // Only an https URL (an upload) or a site path (/images/...): never "//host" or javascript:.
    if (!/^https:\/\/\S+$/.test(heroImageUrl) && !/^\/(?!\/)\S+$/.test(heroImageUrl))
      return fail("Hibás kép-cím.");
  }

  const faqRaw = r.faq ?? [];
  if (!Array.isArray(faqRaw)) return fail("Hibás GYIK.");
  if (faqRaw.length > LANDING_LIMITS.faqItems)
    return fail(`Legfeljebb ${LANDING_LIMITS.faqItems} GYIK-kérdés lehet.`);
  const faq: LandingFaqItem[] = [];
  for (let i = 0; i < faqRaw.length; i++) {
    const item: unknown = faqRaw[i];
    const q = str((item as Record<string, unknown>)?.question);
    const a = str((item as Record<string, unknown>)?.answer);
    if (!q && !a) continue; // an empty row left in the form
    if (!q || !a) return fail(`A(z) ${i + 1}. GYIK-sorból hiányzik a kérdés vagy a válasz.`);
    if (q.length > LANDING_LIMITS.question || a.length > LANDING_LIMITS.answer)
      return fail(`A(z) ${i + 1}. GYIK-sor túl hosszú.`);
    faq.push({ question: q, answer: a });
  }

  const position = Number.isInteger(r.position) ? (r.position as number) : 0;

  return {
    ok: true,
    value: {
      slug,
      active: r.active === true,
      position,
      categoryKind,
      category,
      gender,
      heading,
      metaTitle,
      metaDescription,
      intro,
      heroImageUrl,
      faq,
      orderFormCta: r.orderFormCta === true,
    },
  };
}

/** Reads the stored faq JSON defensively (rows written by older code or by hand). */
export function parseFaq(value: unknown): LandingFaqItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const q = str((item as Record<string, unknown>)?.question);
    const a = str((item as Record<string, unknown>)?.answer);
    return q && a ? [{ question: q, answer: a }] : [];
  });
}

export type IntroBlock = { type: "heading"; text: string } | { type: "paragraph"; text: string };

/**
 * The intro's plain-text format: blocks separated by a blank line; a block starting with
 * "## " is a subheading; single line breaks inside a paragraph become spaces.
 */
export function parseIntro(intro: string): IntroBlock[] {
  return intro
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((block) =>
      block.startsWith("## ")
        ? { type: "heading" as const, text: block.slice(3).replace(/\s+/g, " ").trim() }
        : { type: "paragraph" as const, text: block.replace(/\s+/g, " ") },
    );
}
