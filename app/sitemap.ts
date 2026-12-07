import type { MetadataRoute } from "next";
import { getActiveProducts } from "@/lib/services/product";
import { getProducts } from "@/lib/malfini/client";
import { getProductDesignConfig } from "@/lib/malfini/categoryConfig";
import { SITE_URL } from "@/lib/seo";
import { getActiveLandingPages } from "@/lib/services/landingPages";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;

  const [localProducts, malfiniProducts, landingPages] = await Promise.all([
    getActiveProducts(),
    getProducts("hu"),
    getActiveLandingPages(),
  ]);

  // lastModified is given only where we know it (local products' updatedAt). A made-up
  // "now" on every request teaches Google to ignore the field, so the rest leave it out.
  // The designer and the order form are noindex, so they are not listed.
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/products`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/contact`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  const localProductRoutes: MetadataRoute.Sitemap = localProducts.map((product) => ({
    url: `${baseUrl}/products/${product.slug}`,
    lastModified: product.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  // Only include Malfini products with a designer config (the ones we sell)
  // that have at least one variant with a front image.
  const malfiniProductRoutes: MetadataRoute.Sitemap = malfiniProducts
    .filter(
      (p) =>
        getProductDesignConfig(p) !== null &&
        p.variants.some((v) => v.images.some((i) => i.viewCode === "a"))
    )
    .map((p) => ({
      url: `${baseUrl}/products/malfini/${p.code}`,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    }));

  // Category landing pages (Admin → Céloldalak): the main entry points from search.
  const landingRoutes: MetadataRoute.Sitemap = landingPages.map((page) => ({
    url: `${baseUrl}/${page.slug}`,
    lastModified: page.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.95,
  }));

  return [...staticRoutes, ...landingRoutes, ...localProductRoutes, ...malfiniProductRoutes];
}
