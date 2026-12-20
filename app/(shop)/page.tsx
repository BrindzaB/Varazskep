import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import MorePrintsScroller, { type AvailablePrint } from "@/components/home/MorePrintsScroller";
import RotatingWord from "@/components/home/RotatingWord";
import JsonLd from "@/components/seo/JsonLd";
import { storeJsonLd, websiteJsonLd } from "@/lib/seo";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import { productsCategoryHref } from "@/lib/shop/productList";
import { getCategoryLandingCard, getCategoryLandingHref } from "@/lib/services/landingPages";
import { getOrderFormOnlyCards } from "@/lib/services/product";
import { orderFormProductHref } from "@/lib/orderForm/links";
import {
  STORE_ADDRESS,
  STORE_ADDRESS_NOTE,
  STORE_HOURS,
  STORE_MAPS_URL,
} from "@/lib/shop/storeInfo";

export const metadata = {
  title: "Varázskép – Egyedi ajándékok",
  description:
    "Tervezz egyedi pólót, bögrét, párnát vagy táskát a beépített tervezőben! Prémium minőség, gyors szállítás.",
};

// Only products the designer can make, so the headline never promises what the shop can't.
const HERO_WORDS = ["pólót", "bögrét", "párnát", "táskát", "pulóvert", "tornazsákot"];

const STEPS = [
  { title: "Válassz terméket", text: "Pólók, bögrék, párnák, táskák." },
  { title: "Tervezd meg", text: "Minta, felirat vagy saját kép." },
  { title: "Rendeld meg", text: "Biztonságos fizetés, gyors szállítás." },
];
const STEP_DOT = ["bg-brand-blue text-white", "bg-brand-violet text-white", "bg-white text-charcoal-dark"];

// Every tile, white or coloured, casts the same soft card shadow.
const TILE = `relative overflow-hidden rounded-3xl sm:rounded-[28px] ${CARD_SHADOW}`;
const EXTRA_PRINTS = [
  { category: "polo-shirts", label: "Galléros póló" },
  { category: "gym-bags", label: "Tornazsák" },
];
// Local photo products (canvas print, puzzle) in the same row, after the Malfini ones:
// a fixed photo, leading to the category's landing page once one is active, until then
// to the Termékek page on that category. `category` is the admin's category name.
const LOCAL_PRINTS = [
  { category: "Puzzle", label: "Puzzle", image: "/images/Termekek_puzzle.jpg" },
  { category: "Vászonkép", label: "Vászonkép", image: "/images/Termekek_vaszonkep.jpg" },
];

// The three tiles of the second category row share one size.
const SMALL_TILE = "aspect-square lg:col-span-4 lg:aspect-auto lg:h-[320px] xl:h-[370px] 2xl:h-[440px]";
// Picture, text and heart: what the designer can place on a product.
const DESIGNER_ICONS = [
  "M4 4h16v16H4zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM20 15l-5-5L4 20",
  "M5 5h14M12 5v14",
  "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
];
// Photos ease in slowly on hover, and ease back out just as slowly.
const PHOTO_ZOOM =
  "transition-transform duration-[900ms] ease-[cubic-bezier(.22,.61,.36,1)] group-hover:scale-[1.045] motion-reduce:transition-none";
const LIFT = "transition-transform duration-200 hover:-translate-y-[3px] motion-reduce:transition-none";

// The category tiles open the category's landing page (Admin → Termékoldalak) once one is
// active; until then, the filtered Termékek page. Refreshed like the landing pages.
export const revalidate = 300;

async function categoryHref(
  kind: "malfini" | "local",
  category: string,
): Promise<string> {
  return (await getCategoryLandingHref(kind, category)) ?? productsCategoryHref(category);
}

// Home page: the poster headline with the rotating product word, then a tile grid
// (media, designer, company order, five categories, steps), the other print
// products, and the visit-us strip.
export default async function HomePage() {
  const [shirtsHref, sweatersHref, mugsHref, pillowsHref, bagsHref] = await Promise.all([
    categoryHref("malfini", "t-shirts"),
    categoryHref("malfini", "sweatshirts"),
    categoryHref("local", "Bögrék"),
    categoryHref("local", "Párnák"),
    categoryHref("malfini", "tote-bags"),
  ]);
  // Products without a home tile, shown first in the "Mit nyomtatunk még?" row once their
  // landing page is active and has a picture.
  const availablePrints = (
    await Promise.all(
      EXTRA_PRINTS.map(async ({ category, label }) => {
        const card = await getCategoryLandingCard("malfini", category);
        return card ? { ...card, label } : null;
      }),
    )
  ).filter((p): p is AvailablePrint => p !== null);
  for (const { category, label, image } of LOCAL_PRINTS) {
    availablePrints.push({ href: await categoryHref("local", category), image, label });
  }
  // Then the order-form-only products (Admin → Termékek), each opening the order form
  // with itself already chosen.
  const customPrints: AvailablePrint[] = (await getOrderFormOnlyCards()).map((p) => ({
    href: orderFormProductHref(p.id),
    image: p.imageUrl ?? "",
    label: p.name,
  }));

  return (
    <>
      <JsonLd data={[storeJsonLd(), websiteJsonLd()]} />
      <section className="px-4 pt-10 text-center sm:pt-16">
        <h1 className="text-[44px] font-black leading-none tracking-[-0.045em] text-charcoal-dark sm:text-7xl lg:text-[112px]">
          <span className="sr-only">Tervezz egyedi pólót, bögrét, párnát vagy táskát</span>
          <span aria-hidden="true">
            Tervezz egyedi
            <br />
            <RotatingWord words={HERO_WORDS} />
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-[44ch] text-base text-muted sm:text-lg">
          Saját minta, felirat vagy fotó - te megtervezed, mi legyártjuk és elküldjük.
        </p>
        <div className="mx-auto mt-6 grid w-full max-w-[20rem] gap-2.5 sm:mt-7 sm:inline-grid sm:w-auto sm:max-w-none sm:grid-cols-2">
          <Link
            href="/designer"
            className={`inline-flex h-12 items-center justify-center rounded-full bg-brand-blue px-6 text-sm font-bold text-white sm:h-[52px] sm:px-7 sm:text-[15px] ${LIFT}`}
          >
            Tervezés megkezdése
          </Link>
          <Link
            href="/products"
            className={`inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-bold text-charcoal-dark sm:h-[52px] sm:px-7 sm:text-[15px] ${LIFT} ${CARD_SHADOW}`}
          >
            Összes termék
          </Link>
        </div>
      </section>

      <section className="mx-auto mt-9 grid max-w-wide grid-cols-2 gap-2.5 px-4 sm:mt-14 sm:gap-4 lg:grid-cols-12 2xl:gap-5">
        {/* Media tile: today the group photo, later a campaign banner or a video. The whole
            tile leads to Termékek. */}
        <Link
          href="/products"
          className={`${TILE} ${LIFT} group col-span-2 aspect-[16/10] bg-[#e7e7e7] lg:col-span-8 lg:row-span-2 lg:aspect-auto lg:min-h-[440px] xl:min-h-[480px] 2xl:min-h-[520px] 2xl:rounded-[32px]`}
        >
          <Image
            src="/images/home/hero-products-v2.jpg"
            alt="Egyedi mintás póló, vászontáska, bögre és párna egy napfényes szobában"
            fill
            priority
            sizes="(min-width: 1536px) 1060px, (min-width: 1024px) 66vw, 100vw"
            className={`object-cover ${PHOTO_ZOOM}`}
          />
          <span className="absolute inset-x-3 bottom-3 flex items-center gap-3.5 rounded-[22px] bg-white/95 py-3 pl-4 pr-3 shadow-[0_8px_28px_rgb(16_24_40/0.09)] backdrop-blur sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[440px] sm:py-3.5 sm:pl-5 2xl:bottom-7 2xl:left-7">
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-charcoal-dark 2xl:text-lg">Ajándék ötletek egy helyen</span>
              <span className="block text-[13px] leading-snug text-muted 2xl:text-sm">
                Pólók, pulóverek, bögrék, párnák és táskák saját mintával.
              </span>
            </span>
            <GoArrow className="bg-brand-blue text-white" />
          </span>
        </Link>

        <ColorTile
          href="/designer"
          className="bg-brand-blue lg:col-span-4"
          title="Tervező"
          text="Minta, szöveg, saját kép - interaktív tervezővel."
          extra={
            <span className="flex gap-1.5 sm:gap-2" aria-hidden="true">
              {DESIGNER_ICONS.map((d) => (
                <span
                  key={d}
                  className="grid h-8 w-8 place-items-center rounded-[10px] bg-white/20 sm:h-10 sm:w-10 sm:rounded-xl"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px]">
                    <path
                      d={d}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              ))}
            </span>
          }
        />
        <ColorTile
          href="/megrendelo-lap"
          className="bg-brand-violet lg:col-span-4"
          title="Céges rendelés?"
          text="Nagyobb tételhez töltsd ki a megrendelő lapot."
        />

        <PhotoTile
          href={shirtsHref}
          src="/images/home/polok.jpg"
          label="Pólók"
          sub="Uniszex, női és gyerek fazonok"
          className="col-span-2 aspect-[16/10] lg:col-span-7 lg:aspect-auto lg:h-[380px] xl:h-[440px] 2xl:h-[520px]"
        />
        <PhotoTile
          href={sweatersHref}
          src="/images/home/pulloverek.jpg"
          label="Pulóverek"
          sub="Környakas és kapucnis"
          className="aspect-square lg:col-span-5 lg:aspect-auto lg:h-[380px] xl:h-[440px] 2xl:h-[520px]"
        />
        <PhotoTile href={mugsHref} src="/images/home/bogrek.jpg" label="Bögrék" className={SMALL_TILE} />
        <PhotoTile href={pillowsHref} src="/images/home/parnak.jpg" label="Párnák" className={SMALL_TILE} />
        <PhotoTile href={bagsHref} src="/images/home/taskak.jpg" label="Táskák" className={SMALL_TILE} />

        <div className={`${TILE} col-span-2 bg-charcoal-dark p-[18px] text-white sm:p-6 lg:col-span-12 xl:flex xl:items-center xl:gap-6 xl:p-8 2xl:rounded-[32px] 2xl:p-10`}>
          {/* Wide screens: the title sits left of the steps. */}
          <h2 className="relative text-lg font-extrabold leading-tight text-white sm:text-[22px] xl:w-[220px] xl:flex-none xl:text-[28px] 2xl:w-[280px] 2xl:text-[34px]">
            Hogyan működik?
          </h2>
          <ol className="relative mt-4 grid gap-2 sm:mt-[18px] sm:grid-cols-3 sm:gap-3 xl:mt-0 xl:flex-1 2xl:gap-5">
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                className="flex items-center gap-3 rounded-[18px] bg-white/[0.07] px-3 py-2.5 sm:block sm:p-3.5 lg:flex lg:gap-3.5 lg:px-4 2xl:rounded-[22px] 2xl:p-5"
              >
                <span
                  className={`grid h-[30px] w-[30px] flex-none place-items-center rounded-full text-[13px] font-bold sm:mb-2.5 lg:mb-0 ${STEP_DOT[i]}`}
                >
                  {i + 1}
                </span>
                <span className="block">
                  <span className="block text-[15px] font-bold">{step.title}</span>
                  <span className="block text-[13px] text-white/70">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* overflow-x-clip: the scroller runs out to the window's right edge on wide screens. */}
      <div className="overflow-x-clip">
      <div className="mx-auto max-w-wide px-4">
        <div className="pt-11 sm:pt-16 2xl:pt-24">
          <MorePrintsScroller available={availablePrints} custom={customPrints} bleed />
        </div>

        <section className="grid gap-2.5 pb-10 pt-7 sm:gap-4 sm:pb-16 sm:pt-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] 2xl:gap-5">
          <div className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-charcoal-dark p-[22px] sm:rounded-[28px] sm:px-[30px] sm:py-7 ${CARD_SHADOW}`}>
            <div>
              <h2 className="text-xl font-extrabold text-white">Látogass el hozzánk</h2>
              <p className="mt-1 text-white/70">
                {STORE_ADDRESS} · {STORE_ADDRESS_NOTE}
              </p>
            </div>
            <a
              href={STORE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-charcoal-dark transition-colors hover:bg-white/90"
            >
              Útvonaltervezés
              <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className={`rounded-3xl bg-white p-[22px] sm:rounded-[28px] sm:px-[30px] sm:py-7 ${CARD_SHADOW}`}>
            <h2 className="mb-2 text-xl font-extrabold text-charcoal-dark">Nyitvatartás</h2>
            <dl>
              {STORE_HOURS.map(({ days, time }) => (
                <div
                  key={days}
                  className="flex justify-between gap-3 border-b border-border-light py-1.5 text-sm last:border-0"
                >
                  <dt className="text-muted">{days}</dt>
                  <dd className="font-bold text-charcoal-dark">{time}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
      </div>
    </>
  );
}

function GoArrow({ className = "bg-white text-charcoal-dark" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-10 w-10 flex-none place-items-center rounded-full sm:h-11 sm:w-11 ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5">
        <path
          d="M5 12h14m-5-5 5 5-5 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function ColorTile({
  href,
  className,
  title,
  text,
  extra,
}: {
  href: string;
  className: string;
  title: string;
  text: string;
  extra?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${TILE} ${LIFT} flex min-h-[190px] flex-col justify-between p-[18px] text-white sm:min-h-[210px] sm:p-6 2xl:rounded-[32px] 2xl:p-8 ${className}`}
    >
      {/* A corner triangle from the logo's shapes. */}
      <span
        aria-hidden="true"
        className="absolute -right-9 -top-9 h-[150px] w-[150px] bg-white/[0.14] [clip-path:polygon(0_0,100%_0,100%_100%)] 2xl:h-[190px] 2xl:w-[190px]"
      />
      <span className="relative">
        <span className="block text-lg font-extrabold leading-tight sm:text-[22px] 2xl:text-[30px]">{title}</span>
        <span className="mt-1.5 block text-sm text-white/90 2xl:text-base">{text}</span>
      </span>
      <span className="relative mt-4 flex items-end justify-between gap-2.5">
        {/* Phones: two tiles share a row, and the extra (the Tervező tile's three tool
            icons) would push the arrow out of the tile — the text says it already. */}
        {extra ? <span className="hidden sm:block">{extra}</span> : <span />}
        <span className="ml-auto">
          <GoArrow />
        </span>
      </span>
    </Link>
  );
}

function PhotoTile({
  href,
  src,
  label,
  sub,
  className,
}: {
  href: string;
  src: string;
  label: string;
  sub?: string;
  className: string;
}) {
  return (
    <Link href={href} className={`${TILE} ${LIFT} group bg-white 2xl:rounded-[32px] ${className}`}>
      <Image
        src={src}
        alt=""
        fill
        sizes="(min-width: 1536px) 940px, (min-width: 1024px) 60vw, 100vw"
        className={`object-cover ${PHOTO_ZOOM}`}
      />
      <span className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-3 rounded-full bg-white/95 py-1.5 pl-3 pr-1.5 text-charcoal-dark backdrop-blur sm:inset-x-3.5 sm:bottom-3.5 sm:py-2 sm:pl-4 sm:pr-2 2xl:inset-x-5 2xl:bottom-5 2xl:py-2.5 2xl:pl-6 2xl:pr-2.5">
        <span className="flex min-w-0 items-baseline gap-3">
          <span className="text-[13px] font-extrabold sm:text-[15px] 2xl:text-xl">{label}</span>
          {sub && (
            <span className="hidden truncate text-sm text-muted md:inline 2xl:text-[15px]">{sub}</span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="grid h-6 w-6 flex-none place-items-center rounded-full bg-brand-blue text-white sm:h-[30px] sm:w-[30px] 2xl:h-10 2xl:w-10"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4 sm:w-4">
            <path
              d="M5 12h14m-5-5 5 5-5 5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
    </Link>
  );
}
