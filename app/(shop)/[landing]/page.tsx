import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import MalfiniProductCard from "@/components/shop/MalfiniProductCard";
import ProductCard from "@/components/shop/ProductCard";
import JsonLd from "@/components/seo/JsonLd";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import ClosedFaqHeight from "@/components/shop/ClosedFaqHeight";
import { getStorefrontCards, getStorefrontCardsByCodes } from "@/lib/malfini/catalog";
import { MALFINI_CATEGORY_LABELS, malfiniCategoryKey } from "@/lib/malfini/categoryConfig";
import { getMalfiniPriceMap } from "@/lib/pricing/resolve";
import { getActiveProducts } from "@/lib/services/product";
import { getPopularProductKeys } from "@/lib/services/popular";
import {
  getActiveLandingPageBySlug,
  getActiveLandingPages,
  type LandingPageRecord,
} from "@/lib/services/landingPages";
import {
  headingParts,
  parseIntro,
  plainHeading,
  type IntroBlock,
  type IntroListItem,
  type LandingHeroImage,
} from "@/lib/landingPages";
import { matchesGender } from "@/lib/shop/gender";
import { productsCategoryHref } from "@/lib/shop/productList";
import { breadcrumbJsonLd, collectionPageJsonLd, faqJsonLd } from "@/lib/seo";

interface Props {
  params: { landing: string };
}

// SEO landing pages (/egyedi-polo, ...), edited under Admin → Termékoldalak. The layout
// follows the home page: a big heading with one highlighted word, the lead and buttons,
// the mockup photos, the intro's sections in a dark tile, the category's popular
// products, the company-order tile and the FAQ.
// ISR, rebuilt on demand like the Termékek page (revalidateStorefront; the daily
// revalidate is a safety net). Unknown slugs are a real 404: nothing above this page
// streams a loading state.
export const dynamic = "force-static";
export const revalidate = 86400;

export async function generateStaticParams() {
  const pages = await getActiveLandingPages();
  return pages.map((p) => ({ landing: p.slug }));
}

function categoryLabel(page: LandingPageRecord): string {
  return page.categoryKind === "malfini"
    ? (MALFINI_CATEGORY_LABELS[page.category] ?? page.category)
    : page.category;
}

// The products marked popular in the admin (Termékek → Népszerű termékek) that belong to
// this page's category, in the admin's order. Gone or inactive products are skipped.
// None when the category sells a single product (a pillow, a tote bag, a canvas print):
// a "popular" pick from one product is no pick, whether or not the admin listed it.
async function loadPopular(page: LandingPageRecord) {
  const none = { malfini: [], local: [] };
  const popularKeys = await getPopularProductKeys();

  if (page.categoryKind === "malfini") {
    const inCategory = (await getStorefrontCards()).filter(
      (p) =>
        malfiniCategoryKey(p) === page.category &&
        matchesGender(p.genderCode, page.gender ?? "Összes"),
    );
    if (inCategory.length <= 1) return none;
    const codes = popularKeys
      .filter((k) => k.startsWith("malfini:"))
      .map((k) => k.slice("malfini:".length));
    if (codes.length === 0) return none;
    const products = (await getStorefrontCardsByCodes(codes)).filter(
      (p) =>
        malfiniCategoryKey(p) === page.category &&
        matchesGender(p.genderCode, page.gender ?? "Összes"),
    );
    // The card shows "X Ft-tól" from the first variant's first size, as on Termékek.
    const priceMap = await getMalfiniPriceMap(
      products.flatMap((p) => (p.priceSku ? [p.priceSku] : [])),
    );
    return {
      malfini: products.map((p) => ({
        product: p,
        minPrice: p.priceSku ? (priceMap[p.priceSku] ?? 0) : 0,
      })),
      local: [],
    };
  }

  const ids = popularKeys
    .filter((k) => k.startsWith("local:"))
    .map((k) => k.slice("local:".length));
  if (ids.length === 0) return none;
  const active = await getActiveProducts();
  if (active.filter((p) => p.category === page.category).length <= 1) return none;
  const local = ids
    .map((id) => active.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined && p.category === page.category);
  return { malfini: [], local };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getActiveLandingPageBySlug(params.landing);
  if (!page) notFound();
  const path = `/${page.slug}`;
  const image = page.heroImages[0];
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "Varázskép",
      locale: "hu_HU",
      url: path,
      title: page.metaTitle,
      description: page.metaDescription,
      ...(image && { images: [{ url: image.url, alt: image.caption ?? plainHeading(page.heading) }] }),
    },
  };
}

// Every tile, white or coloured, casts the same soft card shadow.
const TILE = `relative overflow-hidden rounded-3xl sm:rounded-[28px] ${CARD_SHADOW}`;
const LIFT =
  "transition-transform duration-200 hover:-translate-y-[3px] motion-reduce:transition-none";

function ArrowCircle({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-11 w-11 flex-none place-items-center rounded-full ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]">
        <path
          d="M5 12h14m-5-5 5 5-5 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

// The pictures float above the page, under the heading: the first one large in front, the
// next two (if any) smaller behind it on either side. Three tags name what the Tervező can
// put on a product.
const PHOTO_SHADOW =
  "shadow-[0_30px_54px_-24px_rgb(16_24_40/0.42),0_10px_22px_-10px_rgb(16_24_40/0.2)]";
const SIDE_CAPTION = "bottom-2.5 left-2.5 px-3 py-1.5 text-xs";

function Photo({
  image,
  alt,
  eager,
  className,
  captionClassName,
}: {
  image: LandingHeroImage;
  alt: string;
  eager?: boolean;
  className: string;
  captionClassName: string;
}) {
  return (
    <figure className={`relative m-0 aspect-square overflow-hidden bg-[#e7e7ea] ${className}`}>
      {/* Admin uploads live on Supabase, which next/image is not set up for. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.url}
        alt={image.caption ?? alt}
        loading={eager ? "eager" : "lazy"}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {image.caption && (
        <figcaption
          className={`absolute max-w-[calc(100%-24px)] rounded-full bg-white font-extrabold text-charcoal-dark ${captionClassName}`}
        >
          {image.caption}
        </figcaption>
      )}
    </figure>
  );
}

// The two smaller pictures stand behind the large one, turned in towards it and a little
// dimmer, so they read as further back. On phones they run off the screen edges; on wide
// screens they overlap the large one less.
const SIDE_PLACE = [
  // Left: a little higher, its right edge tucked behind the large picture.
  "-mr-[14%] mt-14 sm:-mr-14 sm:mt-20 lg:-mr-12 lg:mt-[120px] xl:-mr-9 2xl:-mr-5 2xl:mt-[140px]",
  // Right: a little lower, its left edge tucked behind.
  "-ml-[14%] mt-20 sm:-ml-14 sm:mt-28 lg:-ml-12 lg:mt-[160px] xl:-ml-9 2xl:-ml-5 2xl:mt-[190px]",
];
const SIDE_TURN = [
  "[transform:perspective(1400px)_rotateY(16deg)_scale(.96)] origin-right",
  "[transform:perspective(1400px)_rotateY(-16deg)_scale(.96)] origin-left",
];

const SIDE_WIDTH =
  "w-[42%] flex-none sm:w-[240px] md:w-[270px] lg:w-[310px] xl:w-[340px] 2xl:w-[380px]";

function SidePhoto({ image, alt, side }: { image: LandingHeroImage; alt: string; side: 0 | 1 }) {
  return (
    <div className={`relative z-0 ${SIDE_WIDTH} ${SIDE_PLACE[side]}`}>
      <div className={side === 0 ? "lp-float-left" : "lp-float-right"}>
        <Photo
          image={image}
          alt={alt}
          className={`rounded-[20px] brightness-[.95] saturate-[.92] sm:rounded-3xl 2xl:rounded-[28px] ${SIDE_TURN[side]} ${PHOTO_SHADOW}`}
          captionClassName={SIDE_CAPTION}
        />
      </div>
    </div>
  );
}

const TAG_TONES = {
  light: {
    box: "bg-white",
    badge: "bg-brand-blue text-white",
    title: "text-charcoal-dark",
    text: "text-muted",
  },
  pink: {
    box: "bg-brand-violet",
    badge: "bg-white text-brand-violet",
    title: "text-white",
    text: "text-white/85",
  },
  dark: {
    box: "bg-charcoal-dark",
    badge: "bg-white text-charcoal-dark",
    title: "text-white",
    text: "text-white/75",
  },
};

function Tag({
  className,
  icon,
  title,
  text,
  tone,
}: {
  className: string;
  icon: ReactNode;
  title: string;
  text: string;
  tone: keyof typeof TAG_TONES;
}) {
  const t = TAG_TONES[tone];
  return (
    <div
      className={`absolute z-10 flex items-center gap-1.5 whitespace-nowrap rounded-xl py-1.5 pl-1.5 pr-2.5 text-left sm:gap-2.5 sm:rounded-[18px] sm:py-3 sm:pl-3 sm:pr-[18px] shadow-[0_24px_40px_-20px_rgb(16_24_40/0.4)] ${t.box} ${className}`}
    >
      <span className={`grid h-6 w-6 place-items-center rounded-md sm:h-9 sm:w-9 sm:rounded-xl ${t.badge}`}>{icon}</span>
      <span>
        <span className={`block text-xs font-extrabold sm:text-[15px] ${t.title}`}>{title}</span>
        <span className={`hidden text-xs sm:block ${t.text}`}>{text}</span>
      </span>
    </div>
  );
}

function PatternsTag({ className }: { className: string }) {
  return (
    <Tag
      className={`lp-tag-3 ${className}`}
      tone="dark"
      title="Minták"
      text="a Tervező mintái közül"
      icon={
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]">
          <path
            d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      }
    />
  );
}

function FloatingPictures({ images, alt }: { images: LandingHeroImage[]; alt: string }) {
  const [main, ...sides] = images;
  return (
    // overflow-x-clip: on phones the side pictures run off the screen edges.
    <div aria-label="Képek" className="overflow-x-clip px-4 pb-8 sm:pb-12">
      <div className="flex items-start justify-center">
        {sides[0] && <SidePhoto image={sides[0]} alt={alt} side={0} />}
        <div className="relative z-10 w-[60%] max-w-[300px] flex-none sm:w-[360px] sm:max-w-none md:w-[400px] lg:w-[440px] xl:w-[480px] 2xl:w-[520px]">
          <div className="lp-float-hero">
            <Photo
              image={main}
              alt={alt}
              eager
              className="rounded-[26px] shadow-[0_56px_90px_-34px_rgb(16_24_40/0.5),0_18px_34px_-16px_rgb(16_24_40/0.22)] sm:rounded-[32px]"
              captionClassName="bottom-3.5 left-3.5 px-3.5 py-1.5 text-[13px]"
            />
          </div>
          {/* The tags sit on the large picture's corners and above the right-hand one. */}
          <div aria-hidden="true">
            <Tag
              className="lp-tag-1 -left-[10%] top-[6%] sm:-left-16 lg:-left-24 lg:top-[8%]"
              tone="light"
              title="Saját fotó"
              text="tölts fel egy képet"
              icon={
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]">
                  <rect
                    x="3"
                    y="5"
                    width="18"
                    height="14"
                    rx="3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <circle cx="9" cy="10" r="1.8" fill="currentColor" />
                  <path
                    d="m4 17 5-4 4 3 3-2 4 3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              }
            />
            <Tag
              className={`lp-tag-2 top-[30%] ${
                sides[1]
                  ? "-right-[22%] sm:-right-24 lg:left-full lg:right-auto lg:top-[16%] lg:ml-8"
                  : "-right-[8%] sm:-right-12"
              }`}
              tone="pink"
              title="Felirat"
              text="név, idézet, dátum"
              icon={<span className="text-[11px] font-black sm:text-lg">Aa</span>}
            />
            <PatternsTag className="-right-[8%] bottom-[8%] sm:-right-14 lg:-right-20 lg:bottom-[7%]" />
          </div>
        </div>
        {sides[1] && <SidePhoto image={sides[1]} alt={alt} side={1} />}
        {/* One side picture: an empty slot on the right keeps the large one centred. */}
        {sides.length === 1 && (
          <div aria-hidden="true" className={`invisible ${SIDE_WIDTH} ${SIDE_PLACE[1]}`} />
        )}
      </div>
    </div>
  );
}

// Text colours of an intro tile: the first one is charcoal, the rest white.
const TONE = {
  dark: { title: "text-white", strong: "text-white", text: "text-white/75" },
  light: { title: "text-charcoal-dark", strong: "text-charcoal-dark", text: "text-charcoal" },
};
type Tone = (typeof TONE)[keyof typeof TONE];

function ItemText({ item, tone }: { item: IntroListItem; tone: Tone }) {
  return (
    <span className="text-[17px] leading-snug">
      {item.strong && <strong className={`font-extrabold ${tone.strong}`}>{item.strong}</strong>}
      {item.strong && " "}
      <span className={tone.text}>{item.text}</span>
    </span>
  );
}

function Block({ block, tone }: { block: IntroBlock; tone: Tone }) {
  if (block.type === "paragraph") {
    return <p className={`text-[15px] leading-relaxed ${tone.text}`}>{block.text}</p>;
  }
  if (block.type === "bullets") {
    return (
      <ul className="space-y-3.5">
        {block.items.map((item, i) => (
          <li key={i} className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="mt-px grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-brand-violet text-white"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5">
                <path
                  d="m5 12.5 4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <ItemText item={item} tone={tone} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ol className="space-y-3.5">
      {block.items.map((item, i) => (
        <li key={i} className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="mt-px grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-brand-blue text-[13px] font-extrabold text-white"
          >
            {i + 1}
          </span>
          <ItemText item={item} tone={tone} />
        </li>
      ))}
    </ol>
  );
}

// Tiles follow each other with the home page grid gap; a block with its own title gets
// the home page section gap above it.
const SECTION_GAP = "mt-2.5 sm:mt-4";
const TITLED_SECTION_GAP = "mt-8 sm:mt-10";

function Section({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`mx-auto max-w-wide px-4 ${className}`}>{children}</section>;
}

// The company-order tile. On wide screens a page with two intro tiles shows it as the
// third tile of that row (inIntroRow); the one in the FAQ row is then hidden.
function CompanyTile({
  className = "",
  matchTile = false,
}: {
  className?: string;
  matchTile?: boolean;
}) {
  return (
    <Link
      href="/megrendelo-lap"
      data-match-tile={matchTile ? true : undefined}
      className={`${TILE} ${LIFT} min-h-[200px] flex-col justify-between gap-6 bg-brand-violet p-6 text-white sm:p-8 2xl:rounded-[32px] 2xl:p-10 ${className}`}
    >
      {/* A corner triangle, as on the home page's colour tiles. */}
      <span
        aria-hidden="true"
        className="absolute -bottom-12 -right-12 h-[190px] w-[190px] bg-white/[0.14] [clip-path:polygon(100%_0,100%_100%,0_100%)]"
      />
      <span className="relative">
        <span className="block text-[26px] font-black leading-tight tracking-[-0.02em] sm:text-[30px]">
          Céges vagy csapatrendelés?
        </span>
        <span className="mt-2.5 block text-base font-semibold leading-normal">
          Nagyobb tételhez töltsd ki a megrendelő lapot.
        </span>
      </span>
      <span className="relative flex justify-end">
        <ArrowCircle className="bg-white text-brand-violet" />
      </span>
    </Link>
  );
}

export default async function LandingPage({ params }: Props) {
  const page = await getActiveLandingPageBySlug(params.landing);
  if (!page) notFound();

  const { malfini, local } = await loadPopular(page);
  const popularCount = malfini.length + local.length;
  const path = `/${page.slug}`;
  const title = plainHeading(page.heading);
  const heading = headingParts(page.heading);
  const { lead, sections } = parseIntro(page.intro);
  // Two intro tiles: on wide screens the company tile joins them as a row of three.
  const companyInIntroRow = sections.length === 2;
  const label = categoryLabel(page);
  const categoryHref = productsCategoryHref(page.category);

  const structuredData = [
    collectionPageJsonLd({
      name: title,
      path,
      description: page.metaDescription,
      items: [
        ...malfini.map(({ product }) => ({
          name: product.name,
          path: `/products/malfini/${product.code}`,
        })),
        ...local.map((p) => ({ name: p.name, path: `/products/${p.slug}` })),
      ],
    }),
    breadcrumbJsonLd([
      { name: "Főoldal", path: "/" },
      { name: title, path },
    ]),
    ...(page.faq.length > 0 ? [faqJsonLd(page.faq)] : []),
  ];

  return (
    <div className="pb-16 sm:pb-20">
      <JsonLd data={structuredData} />

      <div className="relative mx-auto max-w-[1280px]">
      <section className="px-4 pb-9 pt-8 text-center sm:pb-11 sm:pt-12">
        <nav aria-label="Morzsamenü" className="text-[13px] text-muted">
          <Link href="/" className="transition-colors hover:text-charcoal-dark">
            Főoldal
          </Link>
          <span aria-hidden="true"> › </span>
          <span className="font-semibold text-charcoal-dark">{title}</span>
        </nav>
        <h1 className="mx-auto mt-4 max-w-[14ch] text-[44px] font-black leading-[1.02] tracking-[-0.045em] text-charcoal-dark [text-wrap:balance] sm:text-6xl lg:text-[80px]">
          {heading.highlight ? (
            <>
              {heading.before}
              <span className="inline-block rounded-[0.22em] bg-brand-blue px-[0.2em] pb-[0.06em] text-white">
                {heading.highlight}
              </span>
              {heading.after}
            </>
          ) : (
            heading.before
          )}
        </h1>
        {lead && (
          <p className="mx-auto mt-5 max-w-[40rem] text-base leading-relaxed text-charcoal sm:text-lg">
            {lead}
          </p>
        )}
        {/* Two equal-width buttons: stacked on phones, side by side from sm (each as wide as the longer one). */}
        <div className="mx-auto mt-6 grid w-full max-w-[20rem] gap-2.5 sm:mt-7 sm:inline-grid sm:w-auto sm:max-w-none sm:grid-cols-2">
          <Link
            href={categoryHref}
            className="inline-flex h-12 items-center justify-center rounded-full bg-brand-blue px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95"
          >
            {label} megtekintése
          </Link>
          <Link
            href="/designer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-bold text-charcoal-dark shadow-[0_1px_4px_rgb(16_24_40/0.1)] transition-colors hover:bg-[#fafafa]"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <path
                d="M4 20h4L19 9l-4-4L4 16v4Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            Tervező megnyitása
          </Link>
        </div>
      </section>

      {page.heroImages.length > 0 && <FloatingPictures images={page.heroImages} alt={title} />}
      </div>

      {sections.length > 0 && (
        <Section className={SECTION_GAP}>
          <div
            className={`grid gap-2.5 sm:gap-4 2xl:gap-5 ${sections.length > 1 ? "md:grid-cols-2" : ""} ${
              sections.length > 2 ? "lg:grid-cols-3" : ""
            } ${companyInIntroRow ? "xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,0.9fr)]" : ""}`}
          >
            {sections.map((section, i) => {
              const tone = i === 0 ? TONE.dark : TONE.light;
              return (
                <div
                  key={i}
                  className={`${TILE} space-y-4 p-6 sm:p-10 2xl:rounded-[32px] ${
                    i === 0 ? "bg-charcoal-dark" : `bg-white ${CARD_SHADOW}`
                  }`}
                >
                  {section.title && (
                    <h2 className={`text-[22px] font-extrabold leading-tight ${tone.title}`}>
                      {section.title}
                    </h2>
                  )}
                  {section.blocks.map((block, j) => (
                    <Block key={j} block={block} tone={tone} />
                  ))}
                </div>
              );
            })}
            {companyInIntroRow && <CompanyTile className="hidden xl:flex" />}
          </div>
        </Section>
      )}

      {popularCount > 0 && (
        <Section className={`${TITLED_SECTION_GAP} 2xl:mt-14`}>
          <h2 className="mb-3.5 text-[28px] font-black tracking-[-0.03em] text-charcoal-dark sm:text-[32px] 2xl:mb-5 2xl:text-[40px]">
            Népszerű {label.toLowerCase()}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 2xl:gap-5">
            {malfini.map(({ product, minPrice }) => (
              <MalfiniProductCard
                key={product.code}
                product={product}
                minPrice={minPrice}
                popular
              />
            ))}
            {local.map((p) => (
              <ProductCard key={p.id} product={p} popular />
            ))}
            <Link
              href={categoryHref}
              className={`${TILE} ${LIFT} flex min-h-[200px] flex-col justify-between gap-4 bg-brand-blue p-5 text-white sm:p-6`}
            >
              {/* A magenta corner, as on the products page band. */}
              <span
                aria-hidden="true"
                className="absolute -bottom-12 -right-12 h-[170px] w-[170px] bg-brand-violet [clip-path:polygon(100%_0,100%_100%,0_100%)]"
              />
              <span className="relative">
                <span className="block text-[22px] font-black leading-tight tracking-[-0.02em] sm:text-[26px]">
                  Teljes kínálat
                </span>
                <span className="mt-1.5 block text-sm font-semibold text-white/90">
                  {label} szűréssel és kereséssel.
                </span>
              </span>
              <span className="relative flex justify-end">
                <ArrowCircle className="bg-white text-brand-blue" />
              </span>
            </Link>
          </div>
        </Section>
      )}

      <Section className={`${SECTION_GAP} ${companyInIntroRow ? "2xl:mt-14" : ""}`}>
        <ClosedFaqHeight
          className={`grid gap-2.5 sm:gap-4 2xl:gap-5 ${page.faq.length > 0 ? "lg:grid-cols-3" : ""}`}
        >
          <CompanyTile matchTile className={`flex ${companyInIntroRow ? "xl:hidden" : ""}`} />
          {page.faq.length > 0 && (
            <div
              data-faq-card
              className={`${TILE} self-start bg-white p-6 sm:p-8 lg:col-span-2 2xl:rounded-[32px] ${CARD_SHADOW} ${
                companyInIntroRow
                  ? "xl:col-span-3 xl:grid xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-10 xl:p-10 2xl:grid-cols-[340px_minmax(0,1fr)]"
                  : ""
              }`}
            >
              <h2 className="text-[26px] font-black tracking-[-0.02em] text-charcoal-dark 2xl:text-[34px]">
                Gyakori kérdések
              </h2>
              {/* Wide, full-width card: the questions run in two columns. */}
              <div
                className={`mt-2 ${companyInIntroRow ? "xl:mt-0 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-12" : ""}`}
              >
                {page.faq.map((item, i) => (
                  <details
                    key={i}
                    className={`group border-t border-[#f0f1f3] first:border-t-0 ${
                      companyInIntroRow ? "xl:[&:nth-child(2)]:border-t-0" : ""
                    }`}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-charcoal-dark [&::-webkit-details-marker]:hidden">
                      {item.question}
                      <span
                        aria-hidden="true"
                        className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-charcoal-dark text-lg leading-none text-white transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="-mt-1 whitespace-pre-line pb-4 leading-relaxed text-muted">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          )}
        </ClosedFaqHeight>
      </Section>
    </div>
  );
}
