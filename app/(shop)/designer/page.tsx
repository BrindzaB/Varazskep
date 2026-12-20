import { redirect } from "next/navigation";
import type { Metadata } from "next";
import DesignerLayout, { type InitialClipart } from "@/components/designer/DesignerLayout";
import ProductPickerPanel from "@/components/designer/ProductPickerPanel";
import { getProductBySlug } from "@/lib/services/product";
import { getActiveClipartById } from "@/lib/services/clipart";
import { isDesignableMockup } from "@/lib/designer/mockupConfig";
import { isShopSize } from "@/lib/designer/photoTemplates";
import { sortLocalSizes } from "@/lib/shop/localSizes";
import { getPickerProducts } from "@/lib/designer/pickerProducts";
import { buildAvailabilityMap } from "@/lib/malfini/client";
import {
  getShownProduct,
  getAvailabilities,
  malfiniProductSkus,
} from "@/lib/malfini/catalog";
import { getProductDesignConfig } from "@/lib/malfini/categoryConfig";
import { getMalfiniPriceMap } from "@/lib/pricing/resolve";
import {
  getPricingSettings,
  printFeesFromSettings,
} from "@/lib/pricing/settings";

export const metadata: Metadata = {
  title: "Tervező – Varázskép",
  description: "Tervezd meg egyedi termékedet a Varázskép online tervezőjével.",
  // A tool, not a landing page: its ?product= URLs would only be thin duplicates in
  // search results. Links out of it are still followed.
  robots: { index: false, follow: true },
};

interface Props {
  searchParams: {
    // Malfini mode
    code?: string;
    colorCode?: string;
    sizeCode?: string;
    // Local mode
    slug?: string;
    color?: string;
    size?: string;
    // A motif from the Minták page, placed on the canvas when the designer opens. Without
    // a product it opens the product chooser as "Mire tegyük?".
    clipart?: string;
    // Editing a cart line: the saved design to load, and (Malfini) the line's SKU, which
    // gives its colour and size.
    design?: string;
    sku?: string;
  };
}

// Design ids are cuids; anything else in ?design= is ignored rather than sent on.
function editDesignIdOf(value: string | undefined): string | undefined {
  return value && /^[a-z0-9]{1,64}$/i.test(value) ? value : undefined;
}

export default async function DesignerPage({ searchParams }: Props) {
  const editDesignId = editDesignIdOf(searchParams.design);

  // Print fees are admin-editable, so the designer must read them rather than
  // hardcode them — otherwise it quotes a fee the checkout will not charge.
  const [printFees, clipart] = await Promise.all([
    getPricingSettings().then(printFeesFromSettings),
    searchParams.clipart ? getActiveClipartById(searchParams.clipart) : null,
  ]);
  const initialClipart: InitialClipart | undefined = clipart
    ? { id: clipart.id, svgUrl: clipart.svgUrl, darkSvgUrl: clipart.darkSvgUrl }
    : undefined;

  // ── Empty state: no URL params — show product picker ──────────────────────
  if (!searchParams.code && !searchParams.slug) {
    const { products, malfiniProducts } = await getPickerProducts();

    // Load the first available product as a blurred background designer.
    const bgCode = products[0]?.code;
    const bgProduct = bgCode
      ? (malfiniProducts.find((p) => p.code === bgCode) ?? null)
      : null;
    const bgVariant =
      bgProduct?.variants.find((v) =>
        v.images.some((i) => i.viewCode === "a")
      ) ?? null;
    const bgNomenclature = bgVariant?.nomenclatures[0] ?? null;

    const [bgPriceMap, bgAvailabilities] = bgProduct
      ? await Promise.all([
          getMalfiniPriceMap(malfiniProductSkus(bgProduct)),
          getAvailabilities([bgProduct.code]),
        ])
      : [{}, []];

    const bgAvailabilityMap = buildAvailabilityMap(bgAvailabilities);

    return (
      <div className="relative h-[calc(100vh-4rem)] overflow-hidden">
        {/* Blurred designer background */}
        {bgProduct && bgVariant && bgNomenclature && (
          <div
            className="pointer-events-none absolute inset-0 select-none blur-sm"
            aria-hidden="true"
          >
            <DesignerLayout
              source="malfini"
              malfiniProduct={bgProduct}
              initialVariant={bgVariant}
              initialNomenclature={bgNomenclature}
              priceMap={bgPriceMap}
              availabilityMap={bgAvailabilityMap}
              printFees={printFees}
            />
          </div>
        )}
        {/* Product picker overlay */}
        <ProductPickerPanel
          products={products}
          motif={clipart ? { id: clipart.id, svgUrl: clipart.svgUrl } : null}
        />
      </div>
    );
  }

  // ── Malfini mode: ?code=M150&colorCode=01&sizeCode=M ──────────────────────
  if (searchParams.code) {
    const product = await getShownProduct(searchParams.code);
    // Only products with a designer config are designable (and sold).
    if (!product || !getProductDesignConfig(product)) redirect("/products");

    // A cart line's SKU names its exact colour and size.
    const skuVariant = searchParams.sku
      ? product.variants.find((v) =>
          v.nomenclatures.some((n) => n.productSizeCode === searchParams.sku)
        )
      : undefined;

    // Resolve variant: match by SKU or colorCode, fall back to first with a front image
    const variant =
      skuVariant ??
      product.variants.find((v) => v.code === searchParams.colorCode) ??
      product.variants.find((v) => v.images.some((i) => i.viewCode === "a")) ??
      product.variants[0];

    if (!variant) redirect("/products");

    // Resolve nomenclature: match by sizeCode, fall back to first
    const nomenclature =
      variant.nomenclatures.find((n) => n.productSizeCode === searchParams.sku) ??
      variant.nomenclatures.find((n) => n.sizeCode === searchParams.sizeCode) ??
      variant.nomenclatures[0];

    if (!nomenclature) redirect("/products");

    const [priceMap, availabilities] = await Promise.all([
      getMalfiniPriceMap(malfiniProductSkus(product)),
      getAvailabilities([product.code]),
    ]);
    const availabilityMap = buildAvailabilityMap(availabilities);

    return (
      <DesignerLayout
        source="malfini"
        malfiniProduct={product}
        initialVariant={variant}
        initialNomenclature={nomenclature}
        priceMap={priceMap}
        availabilityMap={availabilityMap}
        printFees={printFees}
        initialClipart={initialClipart}
        editDesignId={editDesignId}
      />
    );
  }

  // ── Local mode: ?slug=egyedi-bogre&color=Fehér&size=330ml ─────────────────
  const slug = searchParams.slug ?? "egyedi-polo";

  // A product is designable only if its mockupType maps to a real code template: a
  // fixed one (mug, pillow…) or a photo product's (canvas print, puzzle).
  let product = await getProductBySlug(slug);
  if (!product || !isDesignableMockup(product.mockupType)) {
    product = await getProductBySlug("egyedi-polo");
  }

  if (!product || !isDesignableMockup(product.mockupType)) {
    redirect("/products");
  }

  // Sizes sold only through the order form (a canvas print's A1 / A0, the A3+ puzzle)
  // are not offered here; the checkout refuses them too.
  const mockupType = product.mockupType;
  const shopVariants = product.variants.filter((v) => isShopSize(mockupType, v.size));
  if (shopVariants.length === 0) redirect("/products");

  const availableColors = Array.from(
    new Set(shopVariants.map((v) => v.color))
  );
  const initialColor = availableColors.includes(searchParams.color ?? "")
    ? searchParams.color!
    : (availableColors[0] ?? "");

  const sizesForColor = sortLocalSizes(
    shopVariants.filter((v) => v.color === initialColor).map((v) => v.size),
    mockupType
  );
  const initialSize = sizesForColor.includes(searchParams.size ?? "")
    ? searchParams.size!
    : (sizesForColor[0] ?? "");

  return (
    <DesignerLayout
      source="local"
      product={product}
      initialColor={initialColor}
      initialSize={initialSize}
      printFees={printFees}
      initialClipart={initialClipart}
      editDesignId={editDesignId}
    />
  );
}
