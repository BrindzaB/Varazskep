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
import JsonLd from "@/components/seo/JsonLd";
import { getCategoryLandingHref } from "@/lib/services/landingPages";
import { breadcrumbJsonLd, metaDescription, productJsonLd } from "@/lib/seo";

interface Props {
  params: { slug: string };
}

// Pre-render all active product pages at build time; the popular badge and the similar
// products are admin-editable, so refresh like the Termékek page does.
export const revalidate = 300;

export async function generateStaticParams() {
  return getAllProductSlugs();
}

type LocalProduct = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

// The product photo first, then each colour's own photo.
function productImages(product: LocalProduct): string[] {
  const links = [product.imageUrl, ...product.variants.map((v) => v.imageUrl)].filter(
    (l): l is string => Boolean(l),
  );
  return Array.from(new Set(links)).slice(0, 8);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug(params.slug);
  if (!product) return {};
  const title = `${product.name} – Varázskép`;
  const description = metaDescription(product.description);
  const image = productImages(product)[0];
  const path = `/products/${product.slug}`;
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
  const categoryHref = product.category
    ? await getCategoryLandingHref("local", product.category)
    : null;

  const path = `/products/${product.slug}`;
  const structuredData = [
    productJsonLd({
      name: product.name,
      path,
      description: metaDescription(product.description, 5000),
      images: productImages(product),
      category: product.category ?? undefined,
      prices: product.variants.map((v) => v.price),
      inStock: product.variants.some((v) => v.stock > 0),
    }),
    breadcrumbJsonLd([
      { name: "Főoldal", path: "/" },
      { name: "Termékek", path: "/products" },
      ...(categoryHref && product.category
        ? [{ name: product.category, path: categoryHref }]
        : []),
      { name: product.name, path },
    ]),
  ];

  return (
    <div className="overflow-x-clip pb-16">
      <JsonLd data={structuredData} />
      <ProductDetails
        product={product}
        colorImages={colorImages}
        popular={popularKeys.includes(`local:${product.id}`)}
        categoryHref={categoryHref ?? undefined}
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
