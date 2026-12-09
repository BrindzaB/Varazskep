import { prisma } from "@/lib/db";
import { getProductCategories } from "@/lib/services/product";
import { MALFINI_CATEGORY_LABELS, MALFINI_CATEGORY_ORDER } from "@/lib/malfini/categoryConfig";
import {
  parseFaq,
  parseHeroImages,
  type LandingCategoryKind,
  type LandingFaqItem,
  type LandingGender,
  type LandingPageInput,
} from "@/lib/landingPages";

export interface LandingPageRecord extends Omit<LandingPageInput, "faq"> {
  id: string;
  faq: LandingFaqItem[];
  updatedAt: Date;
}

type Row = Awaited<ReturnType<typeof prisma.landingPage.findFirstOrThrow>>;

function toRecord(row: Row): LandingPageRecord {
  return {
    id: row.id,
    slug: row.slug,
    active: row.active,
    position: row.position,
    categoryKind: row.categoryKind as LandingCategoryKind,
    category: row.category,
    gender: (row.gender as LandingGender | null) ?? null,
    heading: row.heading,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    intro: row.intro,
    heroImages: parseHeroImages(row.heroImages),
    faq: parseFaq(row.faq),
    updatedAt: row.updatedAt,
  };
}

const ORDER = [{ position: "asc" as const }, { heading: "asc" as const }];

export async function getAllLandingPagesAdmin(): Promise<LandingPageRecord[]> {
  return (await prisma.landingPage.findMany({ orderBy: ORDER })).map(toRecord);
}

export async function getLandingPageById(id: string): Promise<LandingPageRecord | null> {
  const row = await prisma.landingPage.findUnique({ where: { id } });
  return row ? toRecord(row) : null;
}

export async function getActiveLandingPages(): Promise<LandingPageRecord[]> {
  return (await prisma.landingPage.findMany({ where: { active: true }, orderBy: ORDER })).map(
    toRecord,
  );
}

export async function getActiveLandingPageBySlug(slug: string): Promise<LandingPageRecord | null> {
  const row = await prisma.landingPage.findFirst({ where: { slug, active: true } });
  return row ? toRecord(row) : null;
}

// Prisma takes the JSON columns as plain objects.
function toData(input: LandingPageInput) {
  return { ...input, faq: input.faq as object[], heroImages: input.heroImages as object[] };
}

export async function createLandingPage(input: LandingPageInput): Promise<LandingPageRecord> {
  return toRecord(await prisma.landingPage.create({ data: toData(input) }));
}

export async function updateLandingPage(
  id: string,
  input: LandingPageInput,
): Promise<LandingPageRecord> {
  return toRecord(
    await prisma.landingPage.update({ where: { id }, data: toData(input) }),
  );
}

export async function deleteLandingPage(id: string): Promise<LandingPageRecord> {
  return toRecord(await prisma.landingPage.delete({ where: { id } }));
}

export async function isLandingSlugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const row = await prisma.landingPage.findUnique({ where: { slug }, select: { id: true } });
  return Boolean(row && row.id !== exceptId);
}

/**
 * Where a home page category tile should point: the active landing page for that
 * category (one without a gender filter), else null (→ the filtered Termékek page).
 */
export async function getCategoryLandingHref(
  categoryKind: LandingCategoryKind,
  category: string,
): Promise<string | null> {
  const row = await prisma.landingPage.findFirst({
    where: { active: true, categoryKind, category, gender: null },
    orderBy: ORDER,
    select: { slug: true },
  });
  return row ? `/${row.slug}` : null;
}

/**
 * A category's active landing page (one without a gender filter) as a card: its link and
 * its first picture. Null when there is no such page or it has no picture.
 */
export async function getCategoryLandingCard(
  categoryKind: LandingCategoryKind,
  category: string,
): Promise<{ href: string; image: string } | null> {
  const row = await prisma.landingPage.findFirst({
    where: { active: true, categoryKind, category, gender: null },
    orderBy: ORDER,
    select: { slug: true, heroImages: true },
  });
  const image = row ? parseHeroImages(row.heroImages)[0] : undefined;
  return row && image ? { href: `/${row.slug}`, image: image.url } : null;
}

/** The admin form's category choices: the clothing categories, then the local ones. */
export async function getLandingCategoryOptions(): Promise<
  { kind: LandingCategoryKind; value: string; label: string }[]
> {
  const local = await getProductCategories();
  return [
    ...MALFINI_CATEGORY_ORDER.map((key) => ({
      kind: "malfini" as const,
      value: key,
      label: MALFINI_CATEGORY_LABELS[key] ?? key,
    })),
    ...local.map((c) => ({ kind: "local" as const, value: c, label: c })),
  ];
}
