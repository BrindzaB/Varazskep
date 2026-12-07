import type { Metadata } from "next";
import { getActiveProducts } from "@/lib/services/product";
import { getProducts } from "@/lib/malfini/client";
import { getMalfiniPriceMap } from "@/lib/pricing/resolve";
import { isStorefrontClothing } from "@/lib/malfini/storefront";
import { getPopularProductKeys } from "@/lib/services/popular";
import { getCategoryIcons } from "@/lib/services/categoryIcons";
import ProductsPageClient from "@/components/shop/ProductsPageClient";

export const revalidate = 300; // Re-validate every 5 minutes (matches Malfini price cache)
// The Malfini catalogue and Redis reads are no-store fetches (too big for Next's data
// cache), and a no-store fetch would turn the page dynamic despite `revalidate`.
// force-static keeps it ISR. Safe: the page reads no cookies or headers, and the
// ?kategoria= query is read on the client (ProductsPageClient).
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Termékek – Varázskép",
  description: "Egyedi pólók és bögrék – válasszon termékeink közül.",
};

export default async function ProductsPage() {
  const [allMalfiniProducts, localProducts, popularKeys, categoryIcons] =
    await Promise.all([
      getProducts("hu"),
      getActiveProducts(),
      getPopularProductKeys(),
      getCategoryIcons(),
    ]);

  // Keep only categories that have a designer config, with a photo for the card.
  const clothingProducts = allMalfiniProducts.filter(isStorefrontClothing);

  // The card shows a single "X Ft-tól" label, so only the representative SKU of
  // each product needs a price — the first variant's first size.
  const reprSkus = clothingProducts.map(
    (p) => p.variants[0]?.nomenclatures[0]?.productSizeCode ?? ""
  );
  const priceMap = await getMalfiniPriceMap(reprSkus.filter(Boolean));

  const clothingWithPrices = clothingProducts.map((p, i) => ({
    ...p,
    minPrice: priceMap[reprSkus[i]] ?? 0,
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
