import type { Metadata } from "next";
import { getActiveProducts } from "@/lib/services/product";
import { getStorefrontCards } from "@/lib/malfini/catalog";
import { getMalfiniPriceMap } from "@/lib/pricing/resolve";
import { getPopularProductKeys } from "@/lib/services/popular";
import { getCategoryIcons } from "@/lib/services/categoryIcons";
import ProductsPageClient from "@/components/shop/ProductsPageClient";

// Rebuilt on demand: the Malfini sync and the admin's product and price changes call
// revalidateStorefront(). The daily revalidate is only a safety net.
export const revalidate = 86400;
// Safe: the page reads no cookies or headers, and the ?kategoria= query is read on the
// client (ProductsPageClient).
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Termékek – Varázskép",
  description: "Egyedi pólók és bögrék – válasszon termékeink közül.",
};

export default async function ProductsPage() {
  const [clothingProducts, localProducts, popularKeys, categoryIcons] =
    await Promise.all([
      getStorefrontCards(),
      getActiveProducts(),
      getPopularProductKeys(),
      getCategoryIcons(),
    ]);

  // The card shows a single "X Ft-tól" label, so only the representative SKU of
  // each product needs a price: the first variant's first size.
  const priceMap = await getMalfiniPriceMap(
    clothingProducts.flatMap((p) => (p.priceSku ? [p.priceSku] : []))
  );

  const clothingWithPrices = clothingProducts.map((p) => ({
    ...p,
    minPrice: p.priceSku ? (priceMap[p.priceSku] ?? 0) : 0,
  }));

  return (
    // The page ground comes from the shop layout. The blue hero band, title and filters
    // live in the client component, since the category buttons sit inside the band.
    <section>
      <ProductsPageClient
        clothingProducts={clothingWithPrices}
        localProducts={localProducts}
        popularKeys={popularKeys}
        categoryIcons={categoryIcons}
      />
    </section>
  );
}
