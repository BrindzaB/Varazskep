import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getProduct,
  getProducts,
  getAvailabilities,
  buildAvailabilityMap,
  malfiniProductSkus,
} from "@/lib/malfini/client";
import { getMalfiniPriceMap } from "@/lib/pricing/resolve";
import { getPopularProductKeys } from "@/lib/services/popular";
import { pickSimilarMalfini } from "@/lib/shop/similar";
import MalfiniProductDetails from "@/components/shop/MalfiniProductDetails";
import MalfiniProductCard from "@/components/shop/MalfiniProductCard";
import { SimilarProducts } from "@/components/shop/ProductDetailLayout";
import JsonLd from "@/components/seo/JsonLd";
import { malfiniCategoryKey, malfiniCategoryLabel } from "@/lib/malfini/categoryConfig";
import { getCategoryLandingHref } from "@/lib/services/landingPages";
import type { MalfiniProduct } from "@/lib/malfini/types";
import { breadcrumbJsonLd, metaDescription, productJsonLd } from "@/lib/seo";

interface Props {
  params: { code: string };
}

// ISR: each page is rendered on its first visit and then served from cache, refreshed
// every 5 minutes like the Termékek page (prices and stock are cached for 5 minutes too).
// The catalogue is too big for Next's data cache (~10MB vs 2MB), so lib/malfini/client.ts
// reads it with no-store fetches (module-level/Redis cache). A no-store fetch would turn
// the page dynamic; force-static keeps it cacheable. The page reads no cookies, headers
// or search params, so force-static changes nothing else.
export const dynamic = "force-static";
export const revalidate = 300;

// The front photo of each colour, for the link preview and the structured data. Malfini
// serves any width via the ~wNNN suffix; 1200px suits link previews and Google Images.
function frontImages(product: MalfiniProduct): string[] {
  const links = product.variants
    .map((v) => v.images.find((i) => i.viewCode === "a")?.link)
    .filter((l): l is string => Boolean(l))
    .map((l) => l.replace(/~w\d+(\.\w+)$/, "~w1200$1"));
  return Array.from(new Set(links)).slice(0, 8);
}

// Malfini's description is a comma-separated feature list ("oldalvarrással, 1:1 bordás
// ..."), shown as bullets on the page. As running text it needs a lead-in sentence.
function malfiniDescriptionText(product: MalfiniProduct): string {
  const features = (product.description ?? "").trim().replace(/[\s.,;]+$/, "");
  const lead = `${product.name} ${product.code} egyedi nyomtatással, saját tervvel a Varázsképtől.`;
  if (!features) return lead;
  return `${lead} ${features.charAt(0).toUpperCase()}${features.slice(1)}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct(params.code, "hu");
  if (!product) return {};
  const title = `${product.name} – Varázskép`;
  const description = metaDescription(malfiniDescriptionText(product));
  const image = frontImages(product)[0];
  const path = `/products/malfini/${product.code}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "Varázskép",
      locale: "hu_HU",
      url: path,
      title,
      description,
      ...(image && { images: [{ url: image, alt: product.name }] }),
    },
  };
}

export default async function MalfiniProductPage({ params }: Props) {
  // getProduct reads the same cached catalogue, so the second lookup costs nothing.
  const [product, catalog, popularKeys] = await Promise.all([
    getProduct(params.code, "hu"),
    getProducts("hu"),
    getPopularProductKeys(),
  ]);
  if (!product) notFound();

  const similar = pickSimilarMalfini(product, catalog, popularKeys);
  // The similar cards show "X Ft-tól" from the first variant's first size, as on the
  // Termékek page.
  const similarSkus = similar.map(
    (p) => p.variants[0]?.nomenclatures[0]?.productSizeCode ?? "",
  );

  // Availabilities take the 3-char product code; pricing takes the SKUs it covers.
  const [priceMap, availabilities, categoryHref] = await Promise.all([
    getMalfiniPriceMap([...malfiniProductSkus(product), ...similarSkus.filter(Boolean)]),
    getAvailabilities([product.code]),
    getCategoryLandingHref("malfini", malfiniCategoryKey(product)),
  ]);

  const availabilityMap = buildAvailabilityMap(availabilities);

  const path = `/products/malfini/${product.code}`;
  const skus = malfiniProductSkus(product);
  const structuredData = [
    productJsonLd({
      name: product.name,
      path,
      description: metaDescription(malfiniDescriptionText(product), 5000),
      images: frontImages(product),
      sku: product.code,
      brand: product.trademark,
      category: malfiniCategoryLabel(product),
      prices: skus.map((sku) => priceMap[sku] ?? 0),
      inStock: skus.some((sku) => (availabilityMap[sku] ?? 0) > 0),
    }),
    breadcrumbJsonLd([
      { name: "Főoldal", path: "/" },
      { name: "Termékek", path: "/products" },
      ...(categoryHref ? [{ name: malfiniCategoryLabel(product), path: categoryHref }] : []),
      { name: product.name, path },
    ]),
  ];

  return (
    <div className="overflow-x-clip pb-16">
      <JsonLd data={structuredData} />
      <MalfiniProductDetails
        product={product}
        priceMap={priceMap}
        availabilityMap={availabilityMap}
        popular={popularKeys.includes(`malfini:${product.code}`)}
        categoryHref={categoryHref ?? undefined}
      />
      {similar.length > 0 && (
        <SimilarProducts>
          {similar.map((p, i) => (
            <MalfiniProductCard
              key={p.code}
              product={p}
              minPrice={priceMap[similarSkus[i]] ?? 0}
              popular={popularKeys.includes(`malfini:${p.code}`)}
            />
          ))}
        </SimilarProducts>
      )}
    </div>
  );
}
