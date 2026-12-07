/**
 * Draft SEO landing pages (Admin → Céloldalak).
 *
 * Usage:
 *   npx tsx scripts/seed-landing-pages.ts
 *
 * Creates each page only if its slug is free, as an inactive draft, so it never
 * overwrites a page edited in the admin. The texts state only what the shop does today
 * (designer features, Malfini clothing, delivery options, the order form, the
 * Dunaújváros shop); printing technique, lead time and minimum quantities are left for
 * the shop to add.
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { validateLandingPageInput } from "../lib/landingPages";

// DIRECT_URL first: the transaction pooler (DATABASE_URL) times out from local machines.
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("ERROR: Missing env var DIRECT_URL / DATABASE_URL.");
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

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

// Starting pictures: the home page's category tile photos. The shop replaces them with
// its own mockups in the admin. Pages without one show no picture until one is uploaded.
const HERO_IMAGES: Record<string, string> = {
  "egyedi-polo": "/images/Termekek_polo.jpg",
  "ceges-polo": "/images/Termekek_polo.jpg",
  "egyedi-bogre": "/images/Termekek_bogre.jpg",
  "egyedi-parna": "/images/Termekek_parna.jpg",
  "egyedi-vaszontaska": "/images/Termekek_vaszontaska.jpg",
};

const PAGES = [
  {
    slug: "egyedi-polo",
    position: 1,
    categoryKind: "malfini",
    category: "t-shirts",
    heading: "Egyedi póló saját tervvel",
    metaTitle: "Egyedi póló nyomtatás saját képpel, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi pólót online: saját fotó, felirat vagy minta, férfi, női és gyerek méretekben, sokféle színben. Szállítás házhoz vagy csomagautomatába.",
    intro: `Egyedi pólót keresel ajándékba, csapatnak, rendezvényre vagy csak magadnak? Nálunk a pólót te tervezed meg: tölts fel egy fotót, írj rá feliratot, vagy válassz a mintáink közül, és mi elkészítjük.

## Milyen pólókra nyomtatunk?

A pólóink a Malfini kínálatából származnak: férfi, női, uniszex és gyerek fazonok, alap és prémium kivitelben, sokféle színben és méretben. Minden termékoldalon megtalálod az anyagösszetételt, a méretválasztékot és a mérettáblázatot, így könnyen kiválaszthatod a neked megfelelőt.

## Így működik

Válaszd ki a pólót, a színt és a méretet, majd nyisd meg a Tervezőt. Itt elhelyezheted a képet vagy a feliratot, és rögtön látod, hogyan fog kinézni. A kész terv a kosárba kerül, a rendelést online fizeted, mi pedig házhoz vagy csomagautomatába küldjük.

Nagyobb mennyiséghez, például céges vagy csapatpólókhoz, használd a megrendelő lapot: ott fizetés nélkül adhatod le az igényedet, és felvesszük veled a kapcsolatot.`,
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
    orderFormCta: false,
  },
  {
    slug: "egyedi-pulover",
    position: 2,
    categoryKind: "malfini",
    category: "sweatshirts",
    heading: "Egyedi pulóver saját tervvel",
    metaTitle: "Egyedi pulóver nyomtatás saját képpel, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi pulóvert online saját fotóval, felirattal vagy mintával, több fazonban, színben és méretben. Szállítás házhoz vagy csomagautomatába.",
    intro: `Egy egyedi pulóver személyes ajándék, és hidegebb napokon is hordható emlék. Nálunk saját fotóval, felirattal vagy a mintáinkkal tervezheted meg.

## Milyen pulóverekre nyomtatunk?

A pulóvereink a Malfini kínálatából származnak, több fazonban, színben és méretben. Az anyagösszetételt, a méreteket és a mérettáblázatot minden termék saját oldalán megtalálod.

## Így működik

Válaszd ki a pulóvert, a színt és a méretet, majd a Tervezőben helyezd el rajta a képet vagy a feliratot. A kész terv a kosárba kerül, a rendelést online fizeted, mi pedig házhoz vagy csomagautomatába küldjük.

Osztálynak, csapatnak vagy cégnek nagyobb mennyiségben? Használd a megrendelő lapot, ahol fizetés nélkül adhatod le az igényedet.`,
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
    orderFormCta: false,
  },
  {
    slug: "egyedi-galleros-polo",
    position: 3,
    categoryKind: "malfini",
    category: "polo-shirts",
    heading: "Egyedi galléros póló",
    metaTitle: "Egyedi galléros póló logóval, felirattal | Varázskép",
    metaDescription:
      "Galléros póló saját logóval vagy felirattal: elegáns viselet munkához, csapatnak, rendezvényre. Tervezd meg online, több színben és méretben.",
    intro: `A galléros póló elegánsabb, mint egy egyszerű póló, mégis kényelmes. Ezért népszerű munkaruhaként, céges rendezvényekre és csapatoknak. Nálunk saját logóval vagy felirattal tervezheted meg.

## Milyen galléros pólókra nyomtatunk?

A galléros pólóink a Malfini kínálatából származnak, több színben és méretben. Az anyagösszetételt és a mérettáblázatot minden termékoldalon megtalálod.

## Így működik

Válaszd ki a pólót, a színt és a méretet, majd a Tervezőben helyezd el rajta a logót vagy a feliratot. Néhány darabot a webshopban rendelhetsz meg, online fizetéssel. Ha az egész csapatnak vagy a cégnek rendelnél, használd a megrendelő lapot: ott fizetés nélkül adhatod le az igényedet, és felvesszük veled a kapcsolatot.`,
    faq: [DESIGNER_FAQ, BULK_FAQ, PRICE_FAQ, DELIVERY_FAQ],
    orderFormCta: true,
  },
  {
    slug: "egyedi-vaszontaska",
    position: 4,
    categoryKind: "malfini",
    category: "tote-bags",
    heading: "Egyedi vászontáska saját tervvel",
    metaTitle: "Egyedi vászontáska nyomtatás saját képpel | Varázskép",
    metaDescription:
      "Tervezz egyedi vászontáskát saját fotóval, felirattal vagy mintával. Praktikus ajándék és tartós reklámhordozó rendezvényekre, cégeknek.",
    intro: `Az egyedi vászontáska praktikus ajándék, amit sokáig használnak. Rendezvényeken és cégeknek pedig tartós reklámhordozó. Nálunk saját képpel, felirattal vagy a mintáinkkal tervezheted meg.

## Így működik

Válaszd ki a táskát és a színt, majd a Tervezőben helyezd el rajta a képet vagy a feliratot. A kész terv a kosárba kerül, a rendelést online fizeted, mi pedig házhoz vagy csomagautomatába küldjük.

A táskáink a Malfini kínálatából származnak, a méreteket és az anyagot a termékoldalakon találod. Rendezvényre vagy cégnek nagyobb mennyiségben a megrendelő lapon fizetés nélkül adhatod le az igényedet.`,
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
    orderFormCta: false,
  },
  {
    slug: "egyedi-tornazsak",
    position: 5,
    categoryKind: "malfini",
    category: "gym-bags",
    heading: "Egyedi tornazsák saját tervvel",
    metaTitle: "Egyedi tornazsák névvel, képpel | Varázskép",
    metaDescription:
      "Tervezz egyedi tornazsákot névvel, fotóval vagy mintával: ovisoknak, iskolásoknak, sportcsapatoknak. Rendeld meg online.",
    intro: `Egy névvel vagy saját képpel tervezett tornazsák az óvodában, az iskolában és az edzésen sem keveredik el. Nálunk felirattal, fotóval vagy a mintáinkkal tervezheted meg.

## Így működik

Válaszd ki a tornazsákot és a színt, majd a Tervezőben helyezd el rajta a nevet, a képet vagy a mintát. A kész terv a kosárba kerül, a rendelést online fizeted, mi pedig házhoz vagy csomagautomatába küldjük.

A tornazsákjaink a Malfini kínálatából származnak, a méreteket és az anyagot a termékoldalakon találod. Egész csoportnak vagy csapatnak a megrendelő lapon fizetés nélkül adhatod le az igényedet.`,
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, BULK_FAQ],
    orderFormCta: false,
  },
  {
    slug: "egyedi-bogre",
    position: 6,
    categoryKind: "local",
    category: "Bögrék",
    heading: "Egyedi bögre saját képpel",
    metaTitle: "Egyedi bögre saját fotóval, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi bögrét saját fotóval, felirattal vagy mintával. Személyes ajándék születésnapra, karácsonyra, kollégáknak. Rendeld meg online.",
    intro: `Az egyedi bögre az egyik legkedveltebb személyes ajándék: egy közös fotó, egy belsős poén vagy egy név, ami minden reggel mosolyt csal az arcra. Nálunk saját képpel, felirattal vagy a mintáinkkal tervezheted meg.

## Így működik

Válaszd ki a bögrét és a színt, majd a Tervezőben helyezd el rajta a fotót vagy a feliratot. A kész terv a kosárba kerül, a rendelést online fizeted, mi pedig házhoz vagy csomagautomatába küldjük.

A bögrék méretét, kivitelét és a további részleteket a termékoldalakon találod.`,
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, SHOP_FAQ],
    orderFormCta: false,
  },
  {
    slug: "egyedi-parna",
    position: 7,
    categoryKind: "local",
    category: "Párnák",
    heading: "Egyedi párna saját fotóval",
    metaTitle: "Egyedi párna saját fotóval, felirattal | Varázskép",
    metaDescription:
      "Tervezz egyedi párnát saját fotóval vagy felirattal: személyes ajándék szülőknek, nagyszülőknek, párodnak. Rendeld meg online.",
    intro: `Egy fotóval vagy személyes felirattal tervezett párna emlék, amit minden nap látni. Szülőknek, nagyszülőknek vagy a párodnak is szép ajándék. Nálunk saját képpel, felirattal vagy a mintáinkkal tervezheted meg.

## Így működik

Válaszd ki a párnát, majd a Tervezőben helyezd el rajta a fotót vagy a feliratot. A kész terv a kosárba kerül, a rendelést online fizeted, mi pedig házhoz vagy csomagautomatába küldjük.

A párna méretét és kivitelét a termékoldalon találod.`,
    faq: [DESIGNER_FAQ, PRICE_FAQ, DELIVERY_FAQ, SHOP_FAQ],
    orderFormCta: false,
  },
  {
    slug: "ceges-polo",
    position: 8,
    categoryKind: "malfini",
    category: "t-shirts",
    heading: "Céges póló, csapatpóló logóval",
    metaTitle: "Céges póló, csapatpóló nyomtatás logóval | Varázskép",
    metaDescription:
      "Céges és csapatpólók saját logóval, nagyobb mennyiségben is. Add le az igényedet a megrendelő lapon fizetés nélkül, és felvesszük veled a kapcsolatot.",
    intro: `Egységes, logós póló a cégnek, a csapatnak, egy rendezvényre vagy egy osztálykirándulásra? Nálunk saját logóval vagy felirattal rendelhetsz pólót nagyobb mennyiségben is.

## Hogyan rendelhetsz nagyobb mennyiséget?

Nagyobb tételhez használd a megrendelő lapot. Kiválasztod a termékeket, megadod a színeket, méreteket és darabszámokat, feltöltöd a logót vagy a mintát, mi pedig felvesszük veled a kapcsolatot. A megrendelő lap leadásakor még nem kell fizetni.

Néhány darabot közvetlenül a webshopban is megrendelhetsz: a Tervezőben helyezd el a logót, és fizess online.

## Milyen pólókra nyomtatunk?

A pólóink a Malfini kínálatából származnak: férfi, női, uniszex és gyerek fazonok sokféle színben és méretben. Céges megjelenéshez a galléros pólóinkat is ajánljuk.`,
    faq: [BULK_FAQ, DESIGNER_FAQ, DELIVERY_FAQ, SHOP_FAQ],
    orderFormCta: true,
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
    const result = validateLandingPageInput(
      { ...page, active: false, gender: null, heroImageUrl: HERO_IMAGES[page.slug] ?? null },
      localCategories,
    );
    if (!result.ok || !result.value) {
      console.error(`SKIP /${page.slug}: ${result.error}`);
      continue;
    }
    const exists = await prisma.landingPage.findUnique({ where: { slug: page.slug } });
    if (exists) {
      // Only fills a missing picture; everything edited in the admin stays as it is.
      if (!exists.heroImageUrl && result.value.heroImageUrl) {
        await prisma.landingPage.update({
          where: { id: exists.id },
          data: { heroImageUrl: result.value.heroImageUrl },
        });
        console.log(`exists /${page.slug} - picture set`);
      } else {
        console.log(`exists /${page.slug} - left as is`);
      }
      continue;
    }
    await prisma.landingPage.create({
      data: { ...result.value, faq: result.value.faq as object[] },
    });
    console.log(`created /${page.slug} (draft)`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
