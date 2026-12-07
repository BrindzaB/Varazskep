import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageBand, { BAND_OVERLAP } from "@/components/shop/PageBand";
import MalfiniProductCard from "@/components/shop/MalfiniProductCard";
import ProductCard from "@/components/shop/ProductCard";
import JsonLd from "@/components/seo/JsonLd";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import { getProducts } from "@/lib/malfini/client";
import { malfiniCategoryKey } from "@/lib/malfini/categoryConfig";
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
import { compareNamesHu, productsCategoryHref } from "@/lib/shop/productList";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  faqJsonLd,
} from "@/lib/seo";

interface Props {
  params: { landing: string };
}

// SEO landing pages (/egyedi-polo, ...), edited under Admin → Céloldalak. ISR like the
// product pages; force-static because the Malfini catalogue is read with no-store
// fetches (see app/(shop)/products/(list)/page.tsx). Unknown slugs are a real 404:
// nothing above this page streams a loading state.
export const dynamic = "force-static";
export const revalidate = 300;

export async function generateStaticParams() {
  const pages = await getActiveLandingPages();
  return pages.map((p) => ({ landing: p.slug }));
}

async function loadProducts(page: LandingPageRecord) {
  const popularKeys = await getPopularProductKeys();
  const rank = (key: string) => {
    const i = popularKeys.indexOf(key);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };

  if (page.categoryKind === "malfini") {
    const catalog = await getProducts("hu");
    const products = catalog
      .filter(
        (p) =>
          isStorefrontClothing(p) &&
          malfiniCategoryKey(p) === page.category &&
          matchesGender(p.genderCode, page.gender ?? "Összes"),
      )
      // Popular first (in the admin's order), then by name, as on the Termékek page.
      .sort(
        (a, b) =>
          rank(`malfini:${a.code}`) - rank(`malfini:${b.code}`) || compareNamesHu(a.name, b.name),
      );
    // The card shows "X Ft-tól" from the first variant's first size, as on Termékek.
    const reprSkus = products.map((p) => p.variants[0]?.nomenclatures[0]?.productSizeCode ?? "");
    const priceMap = await getMalfiniPriceMap(reprSkus.filter(Boolean));
    return {
      popularKeys,
      malfini: products.map((p, i) => ({ product: p, minPrice: priceMap[reprSkus[i]] ?? 0 })),
      local: [],
    };
  }

  const local = (await getActiveProducts())
    .filter((p) => p.category === page.category)
    .sort((a, b) => rank(`local:${a.id}`) - rank(`local:${b.id}`) || compareNamesHu(a.name, b.name));
  return { popularKeys, malfini: [], local };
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
    },
  };
}

export default async function LandingPage({ params }: Props) {
  const page = await getActiveLandingPageBySlug(params.landing);
  if (!page) notFound();

  const { popularKeys, malfini, local } = await loadProducts(page);
  const count = malfini.length + local.length;
  const path = `/${page.slug}`;
  const intro = parseIntro(page.intro);
  // The full, filterable list of this category on the Termékek page.
  const allHref = productsCategoryHref(page.category);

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
      <PageBand
        title={page.heading}
        subtitle={`${count} termék, egyedi nyomtatással`}
      />
      <div className={`${BAND_OVERLAP} space-y-10 px-4 pb-16`}>
        <div className="mx-auto max-w-layout space-y-10">
          <section className={`rounded-3xl bg-white p-6 sm:p-8 ${CARD_SHADOW}`}>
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
                href="/designer"
                className="inline-flex h-11 items-center rounded-full bg-brand-blue px-5 text-sm font-bold text-white transition-[filter] hover:brightness-95"
              >
                Tervezés megkezdése
              </Link>
              {page.orderFormCta && (
                <Link
                  href="/megrendelo-lap"
                  className="inline-flex h-11 items-center rounded-full bg-surface px-5 text-sm font-bold text-charcoal-dark transition-colors hover:bg-[#ececef]"
                >
                  Rendelés megrendelő lapon
                </Link>
              )}
            </div>
          </section>

          <section aria-label="Termékek">
            {count === 0 ? (
              <p className="rounded-3xl bg-white px-6 py-16 text-center text-muted">
                Ebben a kategóriában most nincs elérhető termék.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
                {malfini.map(({ product, minPrice }) => (
                  <MalfiniProductCard
                    key={product.code}
                    product={product}
                    minPrice={minPrice}
                    popular={popularKeys.includes(`malfini:${product.code}`)}
                  />
                ))}
                {local.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    popular={popularKeys.includes(`local:${p.id}`)}
                  />
                ))}
              </div>
            )}
            <div className="mt-6 text-center">
              <Link
                href={allHref}
                className="text-sm font-semibold text-brand-blue hover:underline"
              >
                Szűrés és keresés a Termékek oldalon →
              </Link>
            </div>
          </section>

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
