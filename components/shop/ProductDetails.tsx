"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { COLOR_MAP } from "@/lib/utils/colors";
import { useCartStore } from "@/lib/cart/cartStore";
import type { ProductWithVariants } from "@/lib/services/product";
import { productsCategoryHref } from "@/lib/shop/productList";
import ProductDetailLayout, {
  DetailActions,
  OPTION_ASIDE_CLASS,
  OptionLabel,
  ProductDetailPhoto,
  StockLine,
  sizeClass,
  swatchClass,
} from "@/components/shop/ProductDetailLayout";

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort(
    (a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b),
  );
}

interface ProductDetailsProps {
  product: ProductWithVariants;
  // Per-colour photos from the variants; a colour without one keeps product.imageUrl.
  colorImages: Record<string, string>;
  // On the admin-curated popular list: shows the "Népszerű" badge on the photo.
  popular?: boolean;
  // The category breadcrumb's target: the category's landing page when one is active,
  // else (omitted) the filtered Termékek page.
  categoryHref?: string;
}

export default function ProductDetails({
  product,
  colorImages,
  popular = false,
  categoryHref,
}: ProductDetailsProps) {
  const { variants } = product;
  const addItem = useCartStore((state) => state.addItem);
  const router = useRouter();

  // Unique colors in the order they appear
  const colors = Array.from(new Set(variants.map((v) => v.color)));

  const [selectedColor, setSelectedColor] = useState(colors[0] ?? "");
  const [displayImageUrl, setDisplayImageUrl] = useState(
    colorImages[colors[0] ?? ""] ?? product.imageUrl ?? null,
  );

  // Sizes available for the selected color, always in S→XXL order
  const sizesForColor = sortSizes(
    variants.filter((v) => v.color === selectedColor).map((v) => v.size),
  );

  const [selectedSize, setSelectedSize] = useState(sizesForColor[0] ?? "");

  // When color changes, reset size to the first available for that color
  function handleColorChange(color: string) {
    setSelectedColor(color);
    const firstSize = variants.find((v) => v.color === color)?.size ?? "";
    setSelectedSize(firstSize);
    const img = colorImages[color];
    if (img) setDisplayImageUrl(img);
  }

  // The specific variant matching the current selection
  const selectedVariant =
    variants.find(
      (v) => v.color === selectedColor && v.size === selectedSize
    ) ?? null;

  const isInStock = selectedVariant ? selectedVariant.stock > 0 : false;

  // A single size (a mug) is no choice: no size note next to the price or the stock.
  const sizeLabel = sizesForColor.length > 1 ? selectedSize : "";

  // URL for the designer with product context pre-loaded
  const designerUrl = `/designer?slug=${product.slug}&color=${encodeURIComponent(selectedColor)}&size=${encodeURIComponent(selectedSize)}`;

  const features = (product.description ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return (
    <ProductDetailLayout
      crumbs={[
        { label: "Termékek", href: "/products" },
        ...(product.category
          ? [{ label: product.category, href: categoryHref ?? productsCategoryHref(product.category) }]
          : []),
        { label: product.name },
      ]}
      chips={product.category ? [product.category] : []}
      title={product.name}
      price={selectedVariant ? selectedVariant.price : null}
      priceNote={sizeLabel ? `${sizeLabel} méret` : undefined}
      photo={
        <ProductDetailPhoto
          imageUrl={displayImageUrl}
          alt={product.name}
          fit="cover"
          popular={popular}
        />
      }
      features={features}
      docs={[]}
    >
      {colors.length > 1 && (
        <div className="mb-6">
          <OptionLabel
            label="Szín"
            aside={<span className={OPTION_ASIDE_CLASS}>{selectedColor}</span>}
          />
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => {
              const isSelected = color === selectedColor;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => handleColorChange(color)}
                  aria-label={color}
                  aria-pressed={isSelected}
                  title={color}
                  className={swatchClass(isSelected)}
                  style={{ backgroundColor: COLOR_MAP[color] ?? "#e9ecef" }}
                />
              );
            })}
          </div>
        </div>
      )}

      <OptionLabel label="Méret" />
      <div className="flex flex-wrap gap-2">
        {sizesForColor.map((size) => (
          <button
            key={size}
            type="button"
            onClick={() => setSelectedSize(size)}
            aria-pressed={size === selectedSize}
            className={sizeClass(size === selectedSize)}
          >
            {size}
          </button>
        ))}
      </div>
      {selectedVariant && <StockLine inStock={isInStock} sizeLabel={sizeLabel} />}

      <DetailActions
        addDisabled={!isInStock || !selectedVariant}
        onAddToCart={() => {
          if (!selectedVariant) return;
          addItem({
            source: "local",
            variantId: selectedVariant.id,
            productName: product.name,
            productSlug: product.slug,
            colorName: selectedColor,
            sizeName: selectedSize,
            price: selectedVariant.price,
            imageUrl: selectedVariant.imageUrl ?? product.imageUrl ?? null,
          });
          router.push("/cart");
        }}
        // Only for products that have a designer mockup
        designerHref={product.mockupType ? designerUrl : null}
      />
    </ProductDetailLayout>
  );
}
