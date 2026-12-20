import type { Metadata } from "next";
import MintakPageClient, {
  type MintakProductContext,
  type MintakClipart,
} from "@/components/shop/MintakPageClient";
import { getActiveClipart } from "@/lib/services/clipart";
import { getProductBySlug } from "@/lib/services/product";
import { getPickerProducts } from "@/lib/designer/pickerProducts";
import { isDesignableMockup } from "@/lib/designer/mockupConfig";
import { isShopSize } from "@/lib/designer/photoTemplates";
import { getShownProduct } from "@/lib/malfini/catalog";
import { getProductDesignConfig } from "@/lib/malfini/categoryConfig";
import { compareNamesHu, PRODUCTS_CATEGORY_PARAM } from "@/lib/shop/productList";

export const metadata: Metadata = {
  title: "Minták – Varázskép",
  description:
    "Kész motívumok szülinapra, karácsonyra, pároknak és még sok alkalomra – válassz egyet, és tedd pólóra, bögrére, párnára vagy táskára.",
  alternates: { canonical: "/mintak" },
};

interface Props {
  // The product a customer brings from its detail page ("Válassz hozzá mintát"), in the
  // designer's own parameters, so a motif can open the designer with both at once.
  searchParams: {
    code?: string;
    colorCode?: string;
    sizeCode?: string;
    slug?: string;
    color?: string;
    size?: string;
    [PRODUCTS_CATEGORY_PARAM]?: string;
    q?: string;
    sotet?: string;
  };
}

// The product brought from a detail page, if it is one the designer can take. Anything
// else (a stale or hand-made link) is dropped and the page shows the plain motif list.
async function resolveProductContext(
  searchParams: Props["searchParams"],
): Promise<MintakProductContext | null> {
  if (searchParams.code) {
    const product = await getShownProduct(searchParams.code);
    if (!product || !getProductDesignConfig(product)) return null;
    const variant =
      product.variants.find((v) => v.code === searchParams.colorCode) ??
      product.variants.find((v) => v.images.some((i) => i.viewCode === "a"));
    if (!variant) return null;
    const nomenclature = variant.nomenclatures.find((n) => n.sizeCode === searchParams.sizeCode);
    const params = new URLSearchParams({ code: product.code, colorCode: variant.code });
    if (nomenclature) params.set("sizeCode", nomenclature.sizeCode);
    return {
      name: product.name,
      detail: variant.name,
      imageUrl: variant.images.find((i) => i.viewCode === "a")?.link ?? null,
      designerHref: `/designer?${params}`,
      productHref: `/products/malfini/${product.code}`,
    };
  }

  if (searchParams.slug) {
    const product = await getProductBySlug(searchParams.slug);
    if (!product || !isDesignableMockup(product.mockupType)) return null;
    // Only sizes sold in the webshop (a photo product's order-form sizes are not).
    const variants = product.variants.filter((v) => isShopSize(product.mockupType, v.size));
    const variant =
      variants.find((v) => v.color === searchParams.color && v.size === searchParams.size) ??
      variants.find((v) => v.color === searchParams.color) ??
      variants[0];
    const params = new URLSearchParams({ slug: product.slug });
    if (variant) {
      params.set("color", variant.color);
      params.set("size", variant.size);
    }
    return {
      name: product.name,
      detail: variant?.color ?? "",
      imageUrl: variant?.imageUrl ?? product.imageUrl ?? null,
      designerHref: `/designer?${params}`,
      productHref: `/products/${product.slug}`,
    };
  }

  return null;
}

export default async function MintakPage({ searchParams }: Props) {
  const [cliparts, context] = await Promise.all([
    getActiveClipart(),
    resolveProductContext(searchParams),
  ]);
  // Only needed when the customer still has to pick a product for the motif.
  const pickerProducts = context ? [] : (await getPickerProducts()).products;

  const items: MintakClipart[] = cliparts
    .map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      svgUrl: c.svgUrl,
      darkSvgUrl: c.darkSvgUrl,
    }))
    .sort((a, b) => compareNamesHu(a.category, b.category) || compareNamesHu(a.name, b.name));

  return (
    <MintakPageClient
      cliparts={items}
      pickerProducts={pickerProducts}
      context={context}
      initialCategory={searchParams[PRODUCTS_CATEGORY_PARAM] ?? null}
      initialQuery={searchParams.q ?? ""}
      initialDarkOnly={searchParams.sotet === "1"}
    />
  );
}
