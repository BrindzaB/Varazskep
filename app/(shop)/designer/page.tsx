import { redirect } from "next/navigation";
import type { Metadata } from "next";
import DesignerLayout from "@/components/designer/DesignerLayout";
import ProductPickerPanel from "@/components/designer/ProductPickerPanel";
import { getActiveProducts, getProductBySlug } from "@/lib/services/product";
import { getFeaturedMalfiniCodes } from "@/lib/services/featured";
import { getMockupConfig } from "@/lib/designer/mockupConfig";
import { buildAvailabilityMap } from "@/lib/malfini/client";
import {
  getShownProduct,
  getShownProductsByCodes,
  getAvailabilities,
  malfiniProductSkus,
} from "@/lib/malfini/catalog";
import {
  getProductDesignConfig,
  malfiniCategoryLabel,
} from "@/lib/malfini/categoryConfig";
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
  };
}

export default async function DesignerPage({ searchParams }: Props) {
  // Print fees are admin-editable, so the designer must read them rather than
  // hardcode them — otherwise it quotes a fee the checkout will not charge.
  const printFees = printFeesFromSettings(await getPricingSettings());

  // ── Empty state: no URL params — show product picker ──────────────────────
  if (!searchParams.code && !searchParams.slug) {
    // Products shown in the picker — the admin-editable featured list.
    const settled = await getShownProductsByCodes(await getFeaturedMalfiniCodes());

    const pickerProducts = settled.flatMap((p) => {
        const variant = p.variants.find((v) =>
          v.images.some((i) => i.viewCode === "a")
        );
        const imageUrl = variant?.images.find((i) => i.viewCode === "a")?.link;
        if (!imageUrl) return [];
        return [
          {
            code: p.code,
            href: `/designer?code=${p.code}`,
            name: p.name,
            categoryName: malfiniCategoryLabel(p),
            imageUrl,
            genderCode: p.genderCode ?? null,
          },
        ];
      });

    // Our own designable products (mugs, pillow, …) follow the Malfini ones: every
    // active product with a designer template, on its first colour photo.
    const localPickerProducts = (await getActiveProducts()).flatMap((p) => {
      if (!getMockupConfig(p.mockupType)) return [];
      const imageUrl = p.variants.find((v) => v.imageUrl)?.imageUrl ?? p.imageUrl;
      if (!imageUrl) return [];
      return [
        {
          code: null,
          href: `/designer?slug=${encodeURIComponent(p.slug)}`,
          name: p.name,
          categoryName: p.category ?? "",
          imageUrl,
          genderCode: null,
        },
      ];
    });

    // Load the first available product as a blurred background designer.
    const bgCode = pickerProducts[0]?.code;
    const bgProduct = bgCode
      ? (settled.find((p) => p.code === bgCode) ?? null)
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
        <ProductPickerPanel products={[...pickerProducts, ...localPickerProducts]} />
      </div>
    );
  }

  // ── Malfini mode: ?code=M150&colorCode=01&sizeCode=M ──────────────────────
  if (searchParams.code) {
    const product = await getShownProduct(searchParams.code);
    // Only products with a designer config are designable (and sold).
    if (!product || !getProductDesignConfig(product)) redirect("/products");

    // Resolve variant: match by colorCode, fall back to first with a front image
    const variant =
      product.variants.find((v) => v.code === searchParams.colorCode) ??
      product.variants.find((v) => v.images.some((i) => i.viewCode === "a")) ??
      product.variants[0];

    if (!variant) redirect("/products");

    // Resolve nomenclature: match by sizeCode, fall back to first
    const nomenclature =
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
      />
    );
  }

  // ── Local mode: ?slug=egyedi-bogre&color=Fehér&size=330ml ─────────────────
  const slug = searchParams.slug ?? "egyedi-polo";

  // A product is designable only if its mockupType maps to a real code template.
  let product = await getProductBySlug(slug);
  if (!product || !getMockupConfig(product.mockupType)) {
    product = await getProductBySlug("egyedi-polo");
  }

  if (!product || !getMockupConfig(product.mockupType)) {
    redirect("/products");
  }

  const availableColors = Array.from(
    new Set(product.variants.map((v) => v.color))
  );
  const initialColor = availableColors.includes(searchParams.color ?? "")
    ? searchParams.color!
    : (availableColors[0] ?? "");

  const sizesForColor = product.variants
    .filter((v) => v.color === initialColor)
    .map((v) => v.size);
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
    />
  );
}
