"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  getProductDesignConfig,
  malfiniCategoryKey,
  malfiniCategoryLabel,
} from "@/lib/malfini/categoryConfig";
import { productsCategoryHref } from "@/lib/shop/productList";
import { GENDER_LABELS } from "@/lib/malfini/genderLabels";
import { useCartStore } from "@/lib/cart/cartStore";
import { cartItemToTracked, malfiniItemId, variantLabel } from "@/lib/analytics/items";
import { trackAddToCart, trackViewItem } from "@/lib/analytics/track";
import { useTrackOnce } from "@/lib/analytics/useTrackOnce";
import type { MalfiniProduct, MalfiniVariant, MalfiniNomenclature } from "@/lib/malfini/types";
import { malfiniSizeLabel, sortNomenclatures } from "@/lib/malfini/sizeOrder";
import ProductDetailLayout, {
  DetailActions,
  OPTION_ASIDE_CLASS,
  OptionLabel,
  ProductDetailPhoto,
  StockLine,
  sizeClass,
  swatchClass,
  type DetailDoc,
  DETAIL_FACTS,
} from "@/components/shop/ProductDetailLayout";

interface MalfiniProductDetailsProps {
  product: MalfiniProduct;
  priceMap: Record<string, number>;       // productSizeCode → HUF
  availabilityMap: Record<string, number>; // productSizeCode → quantity
  // On the admin-curated popular list: shows the "Népszerű" badge on the photo.
  popular?: boolean;
}

// Malfini photo views the page offers, each only where the colour has that photo:
// a = front, b = back, c = side (three-quarter) view.
const VIEWS = [
  { key: "a", label: "Elöl" },
  { key: "b", label: "Hátul" },
  { key: "c", label: "Oldalt", thumbOnly: true },
];

// What the "Így készül a …" card calls the product, by storefront category.
const PROCESS_NOUN: Record<string, string> = {
  "t-shirts": "pólód",
  sweatshirts: "pulóvered",
  "polo-shirts": "galléros pólód",
  "gym-bags": "tornazsákod",
  "tote-bags": "vászontáskád",
};

function viewImage(variant: MalfiniVariant, viewCode: string): string | null {
  return variant.images.find((i) => i.viewCode === viewCode)?.link ?? null;
}

export default function MalfiniProductDetails({
  product,
  priceMap,
  availabilityMap,
  popular = false,
}: MalfiniProductDetailsProps) {
  const addItem = useCartStore((state) => state.addItem);
  const router = useRouter();

  // Only show variants that have a front image.
  const variantsWithImage = product.variants.filter((v) =>
    v.images.some((i) => i.viewCode === "a"),
  );

  const firstVariant = variantsWithImage[0] ?? product.variants[0];

  const [selectedVariantCode, setSelectedVariantCode] = useState(
    firstVariant?.code ?? "",
  );
  const [selectedSizeCode, setSelectedSizeCode] = useState(
    firstVariant?.nomenclatures[0]?.sizeCode ?? "",
  );
  const [view, setView] = useState("a");

  // Derived from state.
  const selectedVariant: MalfiniVariant =
    product.variants.find((v) => v.code === selectedVariantCode) ??
    product.variants[0];

  const selectedNomenclature: MalfiniNomenclature =
    selectedVariant.nomenclatures.find(
      (n) => n.sizeCode === selectedSizeCode,
    ) ?? selectedVariant.nomenclatures[0];

  const price = priceMap[selectedNomenclature?.productSizeCode ?? ""] ?? 0;
  const inStock =
    (availabilityMap[selectedNomenclature?.productSizeCode ?? ""] ?? 0) > 0;
  const sizeLabel = selectedNomenclature
    ? malfiniSizeLabel(selectedNomenclature.sizeName)
    : "";

  // The views this colour has a photo for; a missing back photo falls back to the front.
  const views = VIEWS.flatMap((v) => {
    const thumbUrl = viewImage(selectedVariant, v.key);
    return thumbUrl ? [{ ...v, thumbUrl }] : [];
  });
  const frontImage = viewImage(selectedVariant, "a");
  const imageUrl = viewImage(selectedVariant, view) ?? frontImage;

  function handleVariantChange(variantCode: string) {
    const newVariant = product.variants.find((v) => v.code === variantCode);
    if (!newVariant) return;

    setSelectedVariantCode(variantCode);
    // Keep the same size if it exists in the new variant, otherwise reset.
    const hasSameSize = newVariant.nomenclatures.some(
      (n) => n.sizeCode === selectedSizeCode,
    );
    if (!hasSameSize) {
      setSelectedSizeCode(newVariant.nomenclatures[0]?.sizeCode ?? "");
    }
  }

  const hasDesigner = getProductDesignConfig(product) !== null;
  // The designer and the Minták page take the same product parameters.
  const productQuery = `code=${product.code}&colorCode=${encodeURIComponent(selectedVariant.code)}&sizeCode=${encodeURIComponent(selectedNomenclature?.sizeCode ?? "")}`;
  const designerUrl = `/designer?${productQuery}`;
  const motifsUrl = `/mintak?${productQuery}`;

  const categoryLabel = malfiniCategoryLabel(product);

  // Once per product, with the colour/size and price the page opened on.
  useTrackOnce(product.code, () =>
    trackViewItem({
      id: malfiniItemId(product.code),
      name: product.name,
      variant: variantLabel(
        selectedVariant.name,
        selectedNomenclature ? malfiniSizeLabel(selectedNomenclature.sizeName) : "",
      ),
      category: categoryLabel,
      price,
      quantity: 1,
    }),
  );
  const genderLabel = product.genderCode ? GENDER_LABELS[product.genderCode] : undefined;

  // Malfini lists features comma-separated; a comma before a digit is a decimal ("2,5 cm").
  const features = (product.description ?? "")
    .split(/,(?!\d)/)
    .map((item) => item.trim())
    .filter(Boolean);

  const docs: DetailDoc[] = [];
  if (product.sizeChartPdf) docs.push({ label: "Mérettáblázat", href: product.sizeChartPdf });
  if (product.productCardPdf) docs.push({ label: "Terméklap", href: product.productCardPdf });

  return (
    <ProductDetailLayout
      crumbs={[
        { label: "Termékek", href: "/products" },
        { label: categoryLabel, href: productsCategoryHref(malfiniCategoryKey(product)) },
        { label: `${product.name} ${product.code}` },
      ]}
      chips={[product.code, genderLabel].filter((c): c is string => Boolean(c))}
      title={product.name}
      price={price}
      priceNote={sizeLabel ? `${sizeLabel} méret` : undefined}
      photo={
        <ProductDetailPhoto
          imageUrl={imageUrl}
          alt={`${product.name} – ${selectedVariant.name}`}
          fit="contain"
          popular={popular}
          views={views}
          activeView={imageUrl === frontImage ? "a" : view}
          onViewChange={setView}
        />
      }
      features={features}
      docs={docs}
      facts={DETAIL_FACTS}
      process={
        hasDesigner
          ? {
              title: `Így készül a ${PROCESS_NOUN[malfiniCategoryKey(product)] ?? "terméked"}`,
              steps: ["Szín és méret kiválasztása", "Tervezés a Tervezőben", "Gyártás és szállítás"],
            }
          : undefined
      }
    >
      {variantsWithImage.length > 1 && (
        <div className="mb-5">
          <OptionLabel
            label="Szín"
            aside={<span className={OPTION_ASIDE_CLASS}>{selectedVariant.name}</span>}
          />
          <div className="flex flex-wrap gap-2">
            {variantsWithImage.map((variant) => {
              const isSelected = variant.code === selectedVariantCode;
              return (
                <button
                  key={variant.code}
                  type="button"
                  onClick={() => handleVariantChange(variant.code)}
                  aria-label={variant.name}
                  aria-pressed={isSelected}
                  title={variant.name}
                  className={swatchClass(isSelected)}
                >
                  {/* Malfini color swatches are icon images, not hex */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={variant.colorIconLink}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* The size chart is linked once, under Dokumentumok. */}
      <OptionLabel label="Méret" />
      <div className="flex flex-wrap gap-2">
        {sortNomenclatures(selectedVariant.nomenclatures).map((nom) => {
          const isSelected = nom.sizeCode === selectedSizeCode;
          const nomInStock = (availabilityMap[nom.productSizeCode] ?? 0) > 0;
          return (
            <button
              key={nom.sizeCode}
              type="button"
              onClick={() => setSelectedSizeCode(nom.sizeCode)}
              aria-pressed={isSelected}
              disabled={!nomInStock}
              title={nomInStock ? undefined : "Nincs készleten"}
              className={sizeClass(isSelected)}
            >
              {malfiniSizeLabel(nom.sizeName)}
            </button>
          );
        })}
      </div>
      {selectedNomenclature && <StockLine inStock={inStock} sizeLabel={sizeLabel} />}

      <DetailActions
        addDisabled={!inStock || !selectedNomenclature}
        onAddToCart={() => {
          if (!selectedNomenclature) return;
          const item = {
            source: "malfini" as const,
            productCode: product.code,
            productSizeCode: selectedNomenclature.productSizeCode,
            productName: product.name,
            colorName: selectedVariant.name,
            sizeName: malfiniSizeLabel(selectedNomenclature.sizeName),
            price,
            imageUrl: frontImage,
          };
          addItem(item);
          trackAddToCart({ ...cartItemToTracked(item), category: categoryLabel });
          router.push("/cart");
        }}
        designerHref={hasDesigner ? designerUrl : null}
        motifsHref={motifsUrl}
      />
    </ProductDetailLayout>
  );
}
