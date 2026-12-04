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

interface Props {
  params: { code: string };
}

// Rendered at request time — module-level catalog cache (~10MB) exceeds
// Next.js's 2MB static generation limit, so ISR / generateStaticParams are not viable.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct(params.code, "hu");
  if (!product) return {};
  return {
    title: `${product.name} – Varázskép`,
    description: product.description,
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
  const [priceMap, availabilities] = await Promise.all([
    getMalfiniPriceMap([...malfiniProductSkus(product), ...similarSkus.filter(Boolean)]),
    getAvailabilities([product.code]),
  ]);

  const availabilityMap = buildAvailabilityMap(availabilities);

  return (
    <div className="overflow-x-clip pb-16">
      <MalfiniProductDetails
        product={product}
        priceMap={priceMap}
        availabilityMap={availabilityMap}
        popular={popularKeys.includes(`malfini:${product.code}`)}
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
