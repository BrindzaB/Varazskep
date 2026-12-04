import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ProductDetails from "@/components/shop/ProductDetails";
import ProductCard from "@/components/shop/ProductCard";
import { SimilarProducts } from "@/components/shop/ProductDetailLayout";
import {
  getActiveProducts,
  getAllProductSlugs,
  getProductBySlug,
} from "@/lib/services/product";
import { getPopularProductKeys } from "@/lib/services/popular";
import { pickSimilarLocal } from "@/lib/shop/similar";

interface Props {
  params: { slug: string };
}

// Pre-render all active product pages at build time; the popular badge and the similar
// products are admin-editable, so refresh like the Termékek page does.
export const revalidate = 300;

export async function generateStaticParams() {
  return getAllProductSlugs();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug(params.slug);
  if (!product) return {};
  return {
    title: `${product.name} – Varázskép`,
    description: product.description ?? undefined,
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const [product, activeProducts, popularKeys] = await Promise.all([
    getProductBySlug(params.slug),
    getActiveProducts(),
    getPopularProductKeys(),
  ]);

  if (!product) notFound();

  // Per-colour images from the variants (DB). Empty map → product.imageUrl.
  const colorImages: Record<string, string> = {};
  for (const v of product.variants) {
    if (v.imageUrl && !colorImages[v.color]) colorImages[v.color] = v.imageUrl;
  }

  const similar = pickSimilarLocal(product, activeProducts, popularKeys);

  return (
    <div className="overflow-x-clip pb-16">
      <ProductDetails
        product={product}
        colorImages={colorImages}
        popular={popularKeys.includes(`local:${product.id}`)}
      />
      {similar.length > 0 && (
        <SimilarProducts>
          {similar.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              popular={popularKeys.includes(`local:${p.id}`)}
            />
          ))}
        </SimilarProducts>
      )}
    </div>
  );
}
