/**
 * Draft SEO landing pages (Admin → Termékoldalak).
 *
 * Usage:
 *   npx tsx scripts/seed-landing-pages.ts                  # create the missing pages
 *   npx tsx scripts/seed-landing-pages.ts --update-drafts  # also rewrite inactive pages
 *
 * Creates each page only if its slug is free, as an inactive draft. --update-drafts also
 * overwrites the content of existing pages that are still inactive (drafts); an active
 * page is never touched. The texts state only what the shop does today (designer
 * features, Malfini clothing, delivery options, the order form, the Dunaújváros shop);
 * printing technique, lead time and minimum quantities are left for the shop to add.
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { validateLandingPageInput, type LandingHeroImage } from "../lib/landingPages";

// DIRECT_URL first: the transaction pooler (DATABASE_URL) times out from local machines.
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("ERROR: Missing env var DIRECT_URL / DATABASE_URL.");
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const UPDATE_DRAFTS = process.argv.includes("--update-drafts");

const DESIGNER_FAQ = {
  question: "Hogyan kerül a saját képem vagy feliratom a termékre?",
  answer:
    "Nyisd meg a Tervezőt, válaszd ki a terméket, a színt és a méretet, majd tölts fel képet, írj feliratot, vagy válassz a mintáink közül. Elhelyezés után a terv a kosárba kerül, és mi aszerint készítjük el a terméket.",
};
const DELIVERY_FAQ = {
  question: "Hogyan kapom meg a rendelést?",
  answer:
    "Házhozszállítással (MPL vagy GLS), vagy csomagautomatába (Foxpost, MPL, GLS) kérheted. A pontos szállítási díjat a pénztárban látod, mielőtt fizetsz.",
};
const PRICE_FAQ = {
  question: "Mennyibe kerül?",
  answer:
    "A termékkártyákon a legolcsóbb változat ára látható („-tól”). A választott méret és szín szerinti árat a termékoldalon, a teljes végösszeget pedig a kosárban és a pénztárban látod, fizetés előtt.",
};
const BULK_FAQ = {
  question: "Nagyobb mennyiséget rendelnék cégnek vagy csapatnak. Hogyan tegyem?",
  answer:
    "Használd a megrendelő lapot: kiválasztod a termékeket és a darabszámokat, feltöltöd a mintát, és mi felvesszük veled a kapcsolatot. A megrendelő lap leadásakor még nem kell fizetni.",
};
const SHOP_FAQ = {
  question: "Személyesen is felkereshetlek titeket?",
  answer:
    "Igen, Dunaújvárosban, a Dózsa György út 4/c alatt (Tojásház Alagsor) hétfőtől csütörtökig 8:00–12:00 és 13:00–18:00 között várunk.",
};

// Starting pictures from the shop's own photos. The shop replaces them with its own
// mockups in the admin; pages without one show no pictures until one is uploaded.
const img = (url: string, caption: string | null = null): LandingHeroImage => ({ url, caption });
const SHIRT = img("/images/Termekek_polo.jpg", "Saját grafikával");
const JERSEY = img("/images/Termekek_sportmez.jpg", "Csapatnak, névvel, számmal");

// The steps every page shares, worded per product.
const steps = (product: string) => `## Így működik

1. Válaszd ki: ${product}
2. Tervezd meg: a Tervezőben, és rögtön látod, hogyan fog kinézni
3. Fizess online: mi házhoz vagy csomagautomatába küldjük`;

const DESIGN_OPTIONS = `- Saját fotó: tölts fel egy képet, és helyezd el a terméken
- Felirat: név, idézet, dátum vagy bármilyen szöveg
- Minták: válassz a Tervező mintái közül`;

const PAGES = [
  {
    slug: "egyedi-polo",
    position: 1,
    categoryKind: "malfini",
    category: "t-shirts",
    heading: "Egyedi *póló* saját mintával",
    metaTitle: "Egyedi póló nyomtatás saját képpel, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi pólót online: saját fotó, felirat vagy minta, férfi, női és gyerek méretekben, sokféle színben. Szállítás házhoz vagy csomagautomatába.",
    intro: `Egyedi pólót keresel ajándékba, csapatnak, rendezvényre vagy csak magadnak? Nálunk a pólót te tervezed meg: tölts fel egy fotót, írj rá feliratot, vagy válassz a mintáink közül, és mi elkészítjük.

## Milyen pólókra nyomtatunk?

- Malfini pólók: férfi, női, uniszex és gyerek fazonban
- Alap és prémium kivitel: sokféle színben és méretben
- Mérettáblázat: minden termékoldalon, az anyagösszetétellel együtt

${steps("a pólót, a színt és a méretet")}`,
    heroImages: [SHIRT, JERSEY],
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
  },
  {
    slug: "egyedi-pulover",
    position: 2,
    categoryKind: "malfini",
    category: "sweatshirts",
    heading: "Egyedi *pulóver* saját mintával",
    metaTitle: "Egyedi pulóver nyomtatás saját képpel, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi pulóvert online saját fotóval, felirattal vagy mintával, több fazonban, színben és méretben. Szállítás házhoz vagy csomagautomatába.",
    intro: `Egy egyedi pulóver személyes ajándék, és hidegebb napokon is hordható emlék. Nálunk saját fotóval, felirattal vagy a mintáinkkal tervezheted meg.

## Milyen pulóverekre nyomtatunk?

- Malfini pulóverek: több fazonban
- Színek és méretek: termékenként a termékoldalon
- Mérettáblázat: minden termékoldalon, az anyagösszetétellel együtt

${steps("a pulóvert, a színt és a méretet")}`,
    heroImages: [],
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
  },
  {
    slug: "egyedi-galleros-polo",
    position: 3,
    categoryKind: "malfini",
    category: "polo-shirts",
    heading: "Egyedi *galléros* póló",
    metaTitle: "Egyedi galléros póló logóval, felirattal | Varázskép",
    metaDescription:
      "Galléros póló saját logóval vagy felirattal: elegáns viselet munkához, csapatnak, rendezvényre. Tervezd meg online, több színben és méretben.",
    intro: `A galléros póló elegánsabb, mint egy egyszerű póló, mégis kényelmes. Ezért népszerű munkaruhaként, céges rendezvényekre és csapatoknak. Nálunk saját logóval vagy felirattal tervezheted meg.

## Milyen galléros pólókra nyomtatunk?

- Malfini galléros pólók: több színben és méretben
- Mérettáblázat: minden termékoldalon, az anyagösszetétellel együtt
- Néhány darab: a webshopban, online fizetéssel

${steps("a pólót, a színt és a méretet")}`,
    heroImages: [],
    faq: [DESIGNER_FAQ, BULK_FAQ, PRICE_FAQ, DELIVERY_FAQ],
  },
  {
    slug: "egyedi-vaszontaska",
    position: 4,
    categoryKind: "malfini",
    category: "tote-bags",
    heading: "Egyedi *vászontáska* saját mintával",
    metaTitle: "Egyedi vászontáska nyomtatás saját képpel | Varázskép",
    metaDescription:
      "Tervezz egyedi vászontáskát saját fotóval, felirattal vagy mintával. Praktikus ajándék és tartós reklámhordozó rendezvényekre, cégeknek.",
    intro: `Az egyedi vászontáska praktikus ajándék, amit sokáig használnak. Rendezvényeken és cégeknek pedig tartós reklámhordozó. Nálunk saját képpel, felirattal vagy a mintáinkkal tervezheted meg.

## Mivel teheted egyedivé?

${DESIGN_OPTIONS}

${steps("a táskát és a színt")}`,
    heroImages: [img("/images/Termekek_vaszontaska.jpg")],
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
  },
  {
    slug: "egyedi-tornazsak",
    position: 5,
    categoryKind: "malfini",
    category: "gym-bags",
    heading: "Egyedi *tornazsák* saját mintával",
    metaTitle: "Egyedi tornazsák névvel, képpel | Varázskép",
    metaDescription:
      "Tervezz egyedi tornazsákot névvel, fotóval vagy mintával: ovisoknak, iskolásoknak, sportcsapatoknak. Rendeld meg online.",
    intro: `Egy névvel vagy saját képpel tervezett tornazsák az óvodában, az iskolában és az edzésen sem keveredik el. Nálunk felirattal, fotóval vagy a mintáinkkal tervezheted meg.

## Mivel teheted egyedivé?

${DESIGN_OPTIONS}

${steps("a tornazsákot és a színt")}`,
    heroImages: [],
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
  },
  {
    slug: "egyedi-bogre",
    position: 6,
    categoryKind: "local",
    category: "Bögrék",
    heading: "Egyedi *bögre* saját képpel",
    metaTitle: "Egyedi bögre saját fotóval, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi bögrét saját fotóval, felirattal vagy mintával. Személyes ajándék születésnapra, karácsonyra, kollégáknak. Rendeld meg online.",
    intro: `Az egyedi bögre az egyik legkedveltebb személyes ajándék: egy közös fotó, egy belsős poén vagy egy név, ami minden reggel mosolyt csal az arcra. Nálunk saját képpel, felirattal vagy a mintáinkkal tervezheted meg.

## Mivel teheted egyedivé?

${DESIGN_OPTIONS}

${steps("a bögrét és a színt")}`,
    heroImages: [img("/images/Termekek_bogre.jpg")],
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, SHOP_FAQ],
  },
  {
    slug: "egyedi-parna",
    position: 7,
    categoryKind: "local",
    category: "Párnák",
    heading: "Egyedi *párna* saját fotóval",
    metaTitle: "Egyedi párna saját fotóval, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi párnát saját fotóval vagy felirattal: személyes ajándék szülőknek, nagyszülőknek, párodnak. Rendeld meg online.",
    intro: `Egy fotóval vagy személyes felirattal tervezett párna emlék, amit minden nap látni. Szülőknek, nagyszülőknek vagy a párodnak is szép ajándék. Nálunk saját képpel, felirattal vagy a mintáinkkal tervezheted meg.

## Mivel teheted egyedivé?

${DESIGN_OPTIONS}

${steps("a párnát")}`,
    heroImages: [img("/images/Termekek_parna.jpg")],
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, SHOP_FAQ],
  },
  {
    slug: "ceges-polo",
    position: 8,
    categoryKind: "malfini",
    category: "t-shirts",
    heading: "*Céges* póló, csapatpóló logóval",
    metaTitle: "Céges póló, csapatpóló nyomtatás logóval | Varázskép",
    metaDescription:
      "Céges és csapatpólók saját logóval, nagyobb mennyiségben is. Add le az igényedet a megrendelő lapon fizetés nélkül, és felvesszük veled a kapcsolatot.",
    intro: `Egységes, logós póló a cégnek, a csapatnak, egy rendezvényre vagy egy osztálykirándulásra? Nálunk saját logóval vagy felirattal rendelhetsz pólót nagyobb mennyiségben is.

## Nagyobb mennyiség a megrendelő lapon

1. Válaszd ki: a termékeket, a színeket, a méreteket és a darabszámokat
2. Töltsd fel: a logót vagy a mintát
3. Mi felvesszük veled a kapcsolatot: a leadáskor még nem kell fizetni

## Milyen pólókra nyomtatunk?

- Malfini pólók: férfi, női, uniszex és gyerek fazonban
- Színek és méretek: termékenként a termékoldalon
- Néhány darab: közvetlenül a webshopban, a Tervezővel és online fizetéssel`,
    heroImages: [JERSEY, SHIRT],
    faq: [BULK_FAQ, DESIGNER_FAQ, DELIVERY_FAQ, SHOP_FAQ],
  },
];

async function main() {
  const rows = await prisma.product.findMany({
    where: { category: { not: null } },
    select: { category: true },
    distinct: ["category"],
  });
  const localCategories = rows.map((r) => r.category).filter((c): c is string => Boolean(c));

  for (const page of PAGES) {
    const result = validateLandingPageInput({ ...page, active: false, gender: null }, localCategories);
    if (!result.ok || !result.value) {
      console.error(`SKIP /${page.slug}: ${result.error}`);
      continue;
    }
    const data = {
      ...result.value,
      faq: result.value.faq as object[],
      heroImages: result.value.heroImages as object[],
    };
    const exists = await prisma.landingPage.findUnique({ where: { slug: page.slug } });
    if (!exists) {
      await prisma.landingPage.create({ data });
      console.log(`created /${page.slug} (draft)`);
    } else if (UPDATE_DRAFTS && !exists.active) {
      await prisma.landingPage.update({ where: { id: exists.id }, data });
      console.log(`updated /${page.slug} (still a draft)`);
    } else {
      console.log(`exists /${page.slug} - left as is${exists.active ? " (active)" : ""}`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
