/**
 * Order-form-only products (megrendelő lap): the print work the shop quotes by hand,
 * taken from the shop's price list valid from November 2026.
 *
 * Usage:
 *   npx tsx scripts/seed-order-form-products.ts          # dry run: prints the plan, no DB
 *   npx tsx scripts/seed-order-form-products.ts --apply  # creates the missing products
 *   npx tsx scripts/seed-order-form-products.ts --apply --inactive
 *       # creates them inactive: use while the live site still runs code from before
 *       # orderFormOnly, which would sell them in the webshop (a 0 Ft one for free).
 *       # Activate them in Admin → Termékek once the new code is deployed.
 *
 * Each product is created only if its slug is free, active and order-form-only, with its
 * variants. An existing product is never touched: edit it in Admin → Termékek.
 * Needs the `20261220150000_add_product_order_form_only` migration applied first.
 *
 * Conventions (see also the admin variant editor's note):
 * - Variant.color holds the type (e.g. "Kétoldalas"); "Alap" when the product has none.
 * - Variant.size "Egyedi méret" = the customer writes the size in the order note; its
 *   price is per m².
 * - Price 0 = "árajánlat alapján". All prices are gross HUF.
 */

const APPLY = process.argv.includes("--apply");
const INACTIVE = process.argv.includes("--inactive");

interface SeedVariant {
  color: string;
  size: string;
  price: number;
}

interface SeedProduct {
  slug: string;
  name: string;
  category: string;
  imageUrl: string;
  description: string;
  variants: SeedVariant[];
}

const BASE = "Alap";
const CUSTOM = "Egyedi méret";
const M2_NOTE =
  "Az „Egyedi méret” ára 1 m²-re vonatkozik; a pontos méretet a vevő a megrendelés szövegében adja meg. 25 m² felett árajánlat alapján.";

// Price list, November 2026 ("Áraink az ÁFA-t tartalmazzák").
const PRODUCTS: SeedProduct[] = [
  {
    slug: "matrica",
    name: "Matrica",
    category: "Reklámhordozók",
    imageUrl: "/images/Termekek_matrica.jpg",
    description: `Öntapadós matrica nyomattal (vinyl), formára vágva is, valamint one way vision ablak- és ajtómatrica. ${M2_NOTE}`,
    variants: [
      { color: "Öntapadós vinyl", size: CUSTOM, price: 11200 },
      { color: "Formára vágott vinyl", size: CUSTOM, price: 16300 },
      { color: "One way vision ablakmatrica", size: CUSTOM, price: 12100 },
    ],
  },
  {
    slug: "naptar",
    name: "Naptár",
    category: "Nyomdai termékek",
    imageUrl: "/images/Termekek_naptar.jpg",
    description:
      "Asztali és falinaptár saját képekkel. Spirálozás külön: 2 000 Ft.",
    variants: [
      { color: "Asztali naptár", size: "160×297 mm", price: 5490 },
      { color: "Falinaptár", size: "A4", price: 5490 },
      { color: "Falinaptár", size: "A3", price: 6490 },
      { color: "Egylapos falinaptár", size: "A3", price: 2990 },
    ],
  },
  {
    slug: "hutomagnes",
    name: "Hűtőmágnes",
    category: "Ajándéktárgyak",
    imageUrl: "/images/Termekek_hutomagnes.jpg",
    description: "Hűtőmágnes saját képpel. Egyéb méretek árajánlat alapján.",
    variants: [
      { color: BASE, size: "90×130 mm", price: 1490 },
      { color: BASE, size: "100×150 mm", price: 1990 },
    ],
  },
  {
    slug: "egerpad",
    name: "Egérpad",
    category: "Ajándéktárgyak",
    imageUrl: "/images/Termekek_egerpad.jpg",
    description: "Egérpad saját képpel.",
    variants: [{ color: BASE, size: "Egy méret", price: 3990 }],
  },
  {
    slug: "fotonyomtatas",
    name: "Fotónyomtatás",
    category: "Nyomdai termékek",
    imageUrl: "/images/Termekek_fotonyomtatas.jpg",
    description: `Fotónyomtatás a szokásos méretekben, darabár. ${M2_NOTE}`,
    variants: [
      { color: BASE, size: "10×15 cm", price: 150 },
      { color: BASE, size: "15×20 cm", price: 300 },
      { color: BASE, size: "A4", price: 1500 },
      { color: BASE, size: "A3", price: 3000 },
      { color: BASE, size: CUSTOM, price: 11200 },
    ],
  },
  {
    slug: "nyakpant",
    name: "Nyakpánt",
    category: "Promóciós termékek",
    imageUrl: "/images/Termekek_nyakpant.jpg",
    description: "Nyomtatott nyakpánt, minimum 50 db. Ár: árajánlat alapján.",
    variants: [{ color: BASE, size: "Egy méret", price: 0 }],
  },
  {
    slug: "molino",
    name: "Molinó",
    category: "Reklámhordozók",
    imageUrl: "/images/Termekek_Molino.jpg",
    description: `Molinó nyomattal (feszíthető ponyva). ${M2_NOTE}`,
    variants: [{ color: BASE, size: CUSTOM, price: 11200 }],
  },
  {
    slug: "nevjegykartya",
    name: "Névjegykártya",
    category: "Nyomdai termékek",
    imageUrl: "/images/Termekek_Nevjegykartya.jpg",
    description:
      "Színes vagy fekete-fehér névjegykártya, 50×90 mm, darabár. Mennyiségi árak – egyoldalas: 50 db 130 Ft, 100–200 db 90 Ft, 200–500 db 65 Ft; kétoldalas: 50 db 150 Ft, 100–200 db 120 Ft, 200–500 db 90 Ft. 1 000 db felett és egyedi kérésnél (kreatív papír, helyi lakkozás) árajánlat alapján.",
    variants: [
      { color: "Egyoldalas", size: "50×90 mm", price: 130 },
      { color: "Kétoldalas", size: "50×90 mm", price: 150 },
    ],
  },
  {
    slug: "plakat",
    name: "Plakát",
    category: "Reklámhordozók",
    imageUrl: "/images/Termekek_Plakat1.jpg",
    description: `Plakát blue back plakátpapírra vagy fotópapírra nyomtatva. ${M2_NOTE}`,
    variants: [
      { color: "Blue back plakátpapír", size: CUSTOM, price: 8700 },
      { color: "Fotópapír", size: CUSTOM, price: 11200 },
    ],
  },
  {
    slug: "tabla",
    name: "Tábla",
    category: "Reklámhordozók",
    imageUrl: "/images/Termekek_tabla.jpg",
    description: `Nyomtatott tábla habosított PVC-ből vagy habkartonból. Nagyformátumú laminálás: 5 000 Ft/m². ${M2_NOTE}`,
    variants: [
      { color: "Habosított PVC, 3 mm", size: CUSTOM, price: 18800 },
      { color: "Habosított PVC, 5 mm", size: CUSTOM, price: 20100 },
      { color: "Habkarton", size: CUSTOM, price: 16300 },
    ],
  },
];

function printPlan() {
  for (const p of PRODUCTS) {
    console.log(`\n${p.name} (/${p.slug}) · ${p.category}`);
    for (const v of p.variants) {
      const price = v.price === 0 ? "árajánlat" : `${v.price.toLocaleString("hu-HU")} Ft`;
      console.log(`  ${v.color} · ${v.size} · ${price}`);
    }
  }
}

async function apply() {
  const { config } = await import("dotenv");
  const { resolve } = await import("path");
  config({ path: resolve(process.cwd(), ".env.local") });
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("../lib/generated/prisma/client");

  // DIRECT_URL first: the transaction pooler (DATABASE_URL) times out from local machines.
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) {
    console.error("ERROR: Missing env var DIRECT_URL / DATABASE_URL.");
    process.exit(1);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    for (const p of PRODUCTS) {
      const existing = await prisma.product.findUnique({
        where: { slug: p.slug },
        select: { id: true },
      });
      if (existing) {
        console.log(`skip    ${p.slug} (already exists)`);
        continue;
      }
      await prisma.product.create({
        data: {
          name: p.name,
          slug: p.slug,
          description: p.description,
          imageUrl: p.imageUrl,
          category: p.category,
          mockupType: null,
          active: !INACTIVE,
          orderFormOnly: true,
          variants: { create: p.variants.map((v) => ({ ...v, stock: 0 })) },
        },
      });
      console.log(
        `created ${p.slug} (${p.variants.length} variants${INACTIVE ? ", inactive" : ""})`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

// Same guard as the admin: a 0 Ft variant is only valid on an order-form-only product,
// and these all are; a negative or fractional price is a typo.
for (const p of PRODUCTS) {
  for (const v of p.variants) {
    if (!Number.isInteger(v.price) || v.price < 0) {
      throw new Error(`Bad price for ${p.slug} ${v.color}/${v.size}: ${v.price}`);
    }
  }
}

if (APPLY) {
  apply().catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  printPlan();
  console.log("\nDry run: nothing written. Run with --apply to create the missing products.");
}
