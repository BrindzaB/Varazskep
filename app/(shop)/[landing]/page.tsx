import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageBand, { BAND_OVERLAP } from "@/components/shop/PageBand";
import MalfiniProductCard from "@/components/shop/MalfiniProductCard";
import ProductCard from "@/components/shop/ProductCard";
import JsonLd from "@/components/seo/JsonLd";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import { getProducts } from "@/lib/malfini/client";
import { MALFINI_CATEGORY_LABELS, malfiniCategoryKey } from "@/lib/malfini/categoryConfig";
import { isStorefrontClothing } from "@/lib/malfini/storefront";
import { getMalfiniPriceMap } from "@/lib/pricing/resolve";
import { getActiveProducts } from "@/lib/services/product";
import { getPopularProductKeys } from "@/lib/services/popular";
import {
  getActiveLandingPageBySlug,
  getActiveLandingPages,
  type LandingPageRecord,
} from "@/lib/services/landingPages";
import { parseIntro } from "@/lib/landingPages";
import { matchesGender } from "@/lib/shop/gender";
import { productsCategoryHref } from "@/lib/shop/productList";
import { breadcrumbJsonLd, collectionPageJsonLd, faqJsonLd } from "@/lib/seo";

interface Props {
  params: { landing: string };
}

// SEO landing pages (/egyedi-polo, ...), edited under Admin → Céloldalak: a picture and
// the text, a button to the filtered Termékek page, the category's popular products and
// an FAQ. ISR like the product pages; force-static because the Malfini catalogue is read
// with no-store fetches (see app/(shop)/products/(list)/page.tsx). Unknown slugs are a
// real 404: nothing above this page streams a loading state.
export const dynamic = "force-static";
export const revalidate = 300;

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
async function loadPopular(page: LandingPageRecord) {
  const popularKeys = await getPopularProductKeys();

  if (page.categoryKind === "malfini") {
    const codes = popularKeys
      .filter((k) => k.startsWith("malfini:"))
      .map((k) => k.slice("malfini:".length));
    if (codes.length === 0) return { malfini: [], local: [] };
    const catalog = await getProducts("hu");
    const products = codes
      .map((code) => catalog.find((p) => p.code === code))
      .filter(
        (p): p is NonNullable<typeof p> =>
          p !== undefined &&
          isStorefrontClothing(p) &&
          malfiniCategoryKey(p) === page.category &&
          matchesGender(p.genderCode, page.gender ?? "Összes"),
      );
    // The card shows "X Ft-tól" from the first variant's first size, as on Termékek.
    const reprSkus = products.map((p) => p.variants[0]?.nomenclatures[0]?.productSizeCode ?? "");
    const priceMap = await getMalfiniPriceMap(reprSkus.filter(Boolean));
    return {
      malfini: products.map((p, i) => ({ product: p, minPrice: priceMap[reprSkus[i]] ?? 0 })),
      local: [],
    };
  }

  const ids = popularKeys
    .filter((k) => k.startsWith("local:"))
    .map((k) => k.slice("local:".length));
  if (ids.length === 0) return { malfini: [], local: [] };
  const active = await getActiveProducts();
  const local = ids
    .map((id) => active.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined && p.category === page.category);
  return { malfini: [], local };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getActiveLandingPageBySlug(params.landing);
  if (!page) notFound();
  const path = `/${page.slug}`;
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
      ...(page.heroImageUrl && { images: [{ url: page.heroImageUrl, alt: page.heading }] }),
    },
  };
}

const SECONDARY_BUTTON =
  "inline-flex h-11 items-center rounded-full bg-surface px-5 text-sm font-bold text-charcoal-dark transition-colors hover:bg-[#ececef]";

export default async function LandingPage({ params }: Props) {
  const page = await getActiveLandingPageBySlug(params.landing);
  if (!page) notFound();

  const { malfini, local } = await loadPopular(page);
  const popularCount = malfini.length + local.length;
  const path = `/${page.slug}`;
  const intro = parseIntro(page.intro);
  const label = categoryLabel(page);

  const structuredData = [
    collectionPageJsonLd({
      name: page.heading,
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
      { name: page.heading, path },
    ]),
    ...(page.faq.length > 0 ? [faqJsonLd(page.faq)] : []),
  ];

  return (
    <>
      <JsonLd data={structuredData} />
      <PageBand title={page.heading} />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <div className="mx-auto max-w-layout space-y-10">
          <section
            className={`grid overflow-hidden rounded-3xl bg-white ${CARD_SHADOW} ${
              page.heroImageUrl ? "md:grid-cols-2" : ""
            }`}
          >
            {page.heroImageUrl && (
              <div className="relative aspect-[4/3] bg-surface md:aspect-auto md:min-h-[420px]">
                {/* Admin uploads live on Supabase, which next/image is not set up for. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={page.heroImageUrl}
                  alt={page.heading}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
            )}
            <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
              <div className="max-w-3xl space-y-4 text-[15px] leading-relaxed text-charcoal">
                {intro.map((block, i) =>
                  block.type === "heading" ? (
                    <h2 key={i} className="pt-2 text-lg font-extrabold text-charcoal-dark">
                      {block.text}
                    </h2>
                  ) : (
                    <p key={i}>{block.text}</p>
                  ),
                )}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={productsCategoryHref(page.category)}
                  className="inline-flex h-11 items-center rounded-full bg-brand-blue px-5 text-sm font-bold text-white transition-[filter] hover:brightness-95"
                >
                  {label} megtekintése
                </Link>
                <Link href="/designer" className={SECONDARY_BUTTON}>
                  Tervezés megkezdése
                </Link>
                {page.orderFormCta && (
                  <Link href="/megrendelo-lap" className={SECONDARY_BUTTON}>
                    Rendelés megrendelő lapon
                  </Link>
                )}
              </div>
            </div>
          </section>

          {popularCount > 0 && (
            <section>
              <h2 className="mb-3.5 text-[22px] font-extrabold tracking-tight text-charcoal-dark">
                Népszerű {label.toLowerCase()}
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
              </div>
            </section>
          )}

          {page.faq.length > 0 && (
            <section className={`rounded-3xl bg-white p-6 sm:p-8 ${CARD_SHADOW}`}>
              <h2 className="text-xl font-extrabold text-charcoal-dark">Gyakori kérdések</h2>
              <div className="mt-4 divide-y divide-gray-100">
                {page.faq.map((item, i) => (
                  <details key={i} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-charcoal-dark">
                      {item.question}
                      <span
                        aria-hidden="true"
                        className="text-brand-blue transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-2 whitespace-pre-line leading-relaxed text-muted">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
