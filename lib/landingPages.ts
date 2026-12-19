// SEO landing pages (e.g. /egyedi-polo): shared types, admin input validation, and the
// plain-text formats of the heading and the intro. Pure functions, so they are
// unit-tested and usable on both the server and in the admin form.

import { MALFINI_CATEGORY_LABELS } from "@/lib/malfini/categoryConfig";
import type { GenderFilter } from "@/lib/shop/gender";

export type LandingCategoryKind = "malfini" | "local";
export type LandingGender = Exclude<GenderFilter, "Összes">;

export const LANDING_GENDERS: LandingGender[] = ["Férfi", "Női", "Gyerek"];

export interface LandingFaqItem {
  question: string;
  answer: string;
}

/** A mockup photo under the heading. caption: the white label on the photo (optional). */
export interface LandingHeroImage {
  url: string;
  caption: string | null;
}

export interface LandingPageInput {
  slug: string;
  active: boolean;
  position: number;
  categoryKind: LandingCategoryKind;
  category: string;
  gender: LandingGender | null;
  // May mark one word or phrase as *highlighted* (see headingParts).
  heading: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  heroImages: LandingHeroImage[];
  faq: LandingFaqItem[];
}

// Field limits. Google shows ~60 characters of a title and ~155 of a description; the
// admin form warns past those, the server only rejects clearly broken input.
export const LANDING_LIMITS = {
  slug: 80,
  heading: 120,
  metaTitle: 120,
  metaDescription: 300,
  intro: 10000,
  heroImages: 3,
  imageUrl: 1000,
  caption: 60,
  faqItems: 20,
  question: 300,
  answer: 2000,
  titleHint: 60,
  descriptionHint: 155,
} as const;

// First path segments the site already uses. A landing page there would be shadowed by
// the existing route (or shadow a future one), so these slugs are refused.
export const RESERVED_SLUGS = new Set([
  "admin", "api", "cart", "checkout", "contact", "designer", "megrendelo-lap", "mintak",
  "order", "products", "rendeles", "sitemap.xml", "robots.txt", "favicon.ico", "opengraph-image",
  "mugs", "images", "_next", "terms", "privacy", "cookies", "impressum",
]);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ValidationResult {
  ok: boolean;
  value?: LandingPageInput;
  error?: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

// Only an https URL (an upload) or a site path (/images/...): never "//host" or javascript:.
const isImageUrl = (url: string): boolean =>
  /^https:\/\/\S+$/.test(url) || /^\/(?!\/)\S+$/.test(url);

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
  if (!plainHeading(heading)) return fail("A főcím (H1) megadása kötelező.");
  if (heading.length > LANDING_LIMITS.heading) return fail("A főcím túl hosszú.");
  const stars = heading.split("*").length - 1;
  if (stars !== 0 && (stars !== 2 || !headingParts(heading).highlight))
    return fail("A főcímben egy szót vagy kifejezést emelhetsz ki, két csillag közé írva, pl. Egyedi *póló* saját mintával.");
  if (!metaTitle) return fail("A keresőben megjelenő cím megadása kötelező.");
  if (metaTitle.length > LANDING_LIMITS.metaTitle) return fail("A keresőben megjelenő cím túl hosszú.");
  if (!metaDescription) return fail("A keresőben megjelenő leírás megadása kötelező.");
  if (metaDescription.length > LANDING_LIMITS.metaDescription)
    return fail("A keresőben megjelenő leírás túl hosszú.");
  if (!intro) return fail("A bevezető szöveg megadása kötelező.");
  if (intro.length > LANDING_LIMITS.intro) return fail("A bevezető szöveg túl hosszú.");

  const imagesRaw = r.heroImages ?? [];
  if (!Array.isArray(imagesRaw)) return fail("Hibás képlista.");
  if (imagesRaw.length > LANDING_LIMITS.heroImages)
    return fail(`Legfeljebb ${LANDING_LIMITS.heroImages} kép lehet.`);
  const heroImages: LandingHeroImage[] = [];
  for (let i = 0; i < imagesRaw.length; i++) {
    const item = imagesRaw[i] as Record<string, unknown> | null;
    const url = str(item?.url);
    const caption = str(item?.caption) || null;
    if (!url || url.length > LANDING_LIMITS.imageUrl || !isImageUrl(url))
      return fail(`A(z) ${i + 1}. kép címe hibás.`);
    if (caption && caption.length > LANDING_LIMITS.caption)
      return fail(`A(z) ${i + 1}. kép felirata túl hosszú (legfeljebb ${LANDING_LIMITS.caption} karakter).`);
    heroImages.push({ url, caption });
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
      heroImages,
      faq,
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

/** Reads the stored heroImages JSON defensively; unusable entries are dropped. */
export function parseHeroImages(value: unknown): LandingHeroImage[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item) => {
      const url = str((item as Record<string, unknown>)?.url);
      const caption = str((item as Record<string, unknown>)?.caption) || null;
      return url && isImageUrl(url) ? [{ url, caption }] : [];
    })
    .slice(0, LANDING_LIMITS.heroImages);
}

// ── Heading ─────────────────────────────────────────────────────────────────────────

/**
 * The heading's format: one word or phrase between two asterisks is highlighted, as the
 * rotating word on the home page ("Egyedi *póló* saját mintával"). Without asterisks the
 * whole heading is plain.
 */
export function headingParts(heading: string): { before: string; highlight: string; after: string } {
  const m = /^([^*]*)\*([^*]+)\*([^*]*)$/.exec(heading);
  if (!m || !m[2].trim()) return { before: plainHeading(heading), highlight: "", after: "" };
  return { before: m[1], highlight: m[2].trim(), after: m[3] };
}

/** The heading as plain text, for the page title, breadcrumbs and structured data. */
export function plainHeading(heading: string): string {
  return heading.replace(/\*/g, "").replace(/\s+/g, " ").trim();
}

// ── Intro ───────────────────────────────────────────────────────────────────────────

/** A list item; "Kulcsszó: szöveg" → strong "Kulcsszó", text "szöveg". */
export interface IntroListItem {
  strong: string | null;
  text: string;
}

export type IntroBlock =
  | { type: "paragraph"; text: string }
  | { type: "bullets"; items: IntroListItem[] }
  | { type: "steps"; items: IntroListItem[] };

export interface IntroSection {
  title: string | null;
  blocks: IntroBlock[];
}

export interface ParsedIntro {
  // The first paragraph, shown under the heading. null when the intro opens otherwise.
  lead: string | null;
  // Everything after it, one section per "## " heading.
  sections: IntroSection[];
}

const BULLET_RE = /^[-•]\s+(.*)$/;
const STEP_RE = /^\d+[.)]\s+(.*)$/;

function listItem(line: string): IntroListItem {
  const i = line.indexOf(": ");
  if (i > 0 && i <= 60) return { strong: line.slice(0, i).trim(), text: line.slice(i + 2).trim() };
  return { strong: null, text: line.trim() };
}

/**
 * The intro's plain-text format:
 * - the first paragraph is the lead under the heading;
 * - a line starting with "## " starts a section with that title;
 * - lines starting with "- " are a list, lines starting with "1. " numbered steps; a
 *   "Kulcsszó: szöveg" item shows its keyword in bold;
 * - other lines are paragraphs, separated by a blank line.
 */
export function parseIntro(intro: string): ParsedIntro {
  const sections: IntroSection[] = [];
  let lead: string | null = null;
  let current: IntroSection | null = null;
  let paragraph: string[] = [];
  let leadOpen = true; // the very first block may become the lead

  const section = (): IntroSection => {
    if (!current) {
      current = { title: null, blocks: [] };
      sections.push(current);
    }
    return current;
  };
  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ").replace(/\s+/g, " ").trim();
    paragraph = [];
    if (leadOpen && lead === null) lead = text;
    else section().blocks.push({ type: "paragraph", text });
    leadOpen = false;
  };
  const pushItem = (type: "bullets" | "steps", text: string) => {
    flushParagraph();
    leadOpen = false;
    const blocks = section().blocks;
    const last = blocks[blocks.length - 1];
    if (last && last.type === type) last.items.push(listItem(text));
    else blocks.push({ type, items: [listItem(text)] });
  };

  for (const raw of intro.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      leadOpen = false;
      current = { title: line.slice(3).replace(/\s+/g, " ").trim(), blocks: [] };
      sections.push(current);
      continue;
    }
    const bullet = BULLET_RE.exec(line);
    if (bullet) {
      pushItem("bullets", bullet[1]);
      continue;
    }
    const step = STEP_RE.exec(line);
    if (step) {
      pushItem("steps", step[1]);
      continue;
    }
    paragraph.push(line);
  }
  flushParagraph();

  return { lead, sections: sections.filter((s) => s.title || s.blocks.length > 0) };
}
