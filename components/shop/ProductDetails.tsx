"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { COLOR_MAP } from "@/lib/utils/colors";
import { useCartStore } from "@/lib/cart/cartStore";
import { cartItemToTracked, localItemId, variantLabel } from "@/lib/analytics/items";
import { trackAddToCart, trackViewItem } from "@/lib/analytics/track";
import { useTrackOnce } from "@/lib/analytics/useTrackOnce";
import type { ProductWithVariants } from "@/lib/services/product";
import { productsCategoryHref } from "@/lib/shop/productList";
import { sortLocalSizes } from "@/lib/shop/localSizes";
import { getPhotoProduct, isShopSize } from "@/lib/designer/photoTemplates";
import { photoSizeDetail } from "@/lib/designer/photoQuality";
import Link from "next/link";
import ProductDetailLayout, {
  DETAIL_FACTS,
  DetailActions,
  OPTION_ASIDE_CLASS,
  OptionLabel,
  ProductDetailPhoto,
  type PhotoView,
  StockLine,
  sizeClass,
  swatchClass,
} from "@/components/shop/ProductDetailLayout";

// What the "Így készül a …" card calls the product, by its (admin-entered) category.
function processNoun(category: string | null): string {
  const c = (category ?? "").toLowerCase();
  if (c.startsWith("bögr")) return "bögréd";
  if (c.startsWith("párn")) return "párnád";
  if (c.startsWith("vászonk")) return "vászonképed";
  if (c.startsWith("puzzle")) return "puzzle-öd";
  return "terméked";
}

interface ProductDetailsProps {
  product: ProductWithVariants;
  // Per-colour photos from the variants; a colour without one keeps product.imageUrl.
  colorImages: Record<string, string>;
  // On the admin-curated popular list: shows the "Népszerű" badge on the photo.
  popular?: boolean;
}

export default function ProductDetails({
  product,
  colorImages,
  popular = false,
}: ProductDetailsProps) {
  // Photo products (canvas print, puzzle): sold with the customer's picture only, and only
  // in the webshop sizes — the order-form-only ones (canvas A1/A0, puzzle A3+) are not
  // offered here (the designer and the checkout refuse them too).
  const photo = getPhotoProduct(product.mockupType);
  const variants = product.variants.filter((v) => isShopSize(product.mockupType, v.size));
  const orderFormSizes = photo
    ? photo.sizes
        .filter((s) => s.channel === "orderForm")
        .filter((s) => product.variants.some((v) => v.size === s.key))
        .map((s) => s.key)
    : [];
  const addItem = useCartStore((state) => state.addItem);
  const router = useRouter();

  // Unique colors in the order they appear
  const colors = Array.from(new Set(variants.map((v) => v.color)));

  const [selectedColor, setSelectedColor] = useState(colors[0] ?? "");
  const [displayImageUrl, setDisplayImageUrl] = useState(
    colorImages[colors[0] ?? ""] ?? product.imageUrl ?? null,
  );
  // Which photo is shown: "main" (the colour's or the product's photo) or a gallery index.
  const [view, setView] = useState("main");

  // Sizes available for the selected color, always in S→XXL order
  const sizesForColor = sortLocalSizes(
    variants.filter((v) => v.color === selectedColor).map((v) => v.size),
    product.mockupType,
  );

  const [selectedSize, setSelectedSize] = useState(sizesForColor[0] ?? "");

  // When color changes, reset size to the first available for that color
  function handleColorChange(color: string) {
    setSelectedColor(color);
    const firstSize = variants.find((v) => v.color === color)?.size ?? "";
    setSelectedSize(firstSize);
    const img = colorImages[color];
    if (img) setDisplayImageUrl(img);
    setView("main");
  }

  // The main photo first, then the admin's gallery photos, as a thumbnail strip (the
  // Malfini garments' front / back / side views); no strip without gallery photos.
  const gallery = product.galleryImages.filter((url) => url !== displayImageUrl);
  const views: PhotoView[] = displayImageUrl
    ? [
        { key: "main", label: product.name, thumbUrl: displayImageUrl, thumbOnly: true },
        ...gallery.map((url, i) => ({
          key: `gallery-${i}`,
          label: `${product.name} – ${i + 2}. kép`,
          thumbUrl: url,
          thumbOnly: true,
        })),
      ]
    : [];
  const shownImageUrl = views.find((v) => v.key === view)?.thumbUrl ?? displayImageUrl;

  // The specific variant matching the current selection
  const selectedVariant =
    variants.find(
      (v) => v.color === selectedColor && v.size === selectedSize
    ) ?? null;

  const isInStock = selectedVariant ? selectedVariant.stock > 0 : false;

  // A single size (a mug) is no choice: no size note next to the price or the stock.
  const sizeLabel = sizesForColor.length > 1 ? selectedSize : "";
  const photoSize = photo?.sizes.find((s) => s.key === selectedSize) ?? null;

  // URL for the designer with product context pre-loaded
  // The designer and the Minták page take the same product parameters.
  const productQuery = `slug=${product.slug}&color=${encodeURIComponent(selectedColor)}&size=${encodeURIComponent(selectedSize)}`;
  const designerUrl = `/designer?${productQuery}`;
  const motifsUrl = `/mintak?${productQuery}`;

  // Once per product, with the colour/size and price the page opened on.
  useTrackOnce(product.slug, () =>
    trackViewItem({
      id: localItemId(product.slug),
      name: product.name,
      variant: variantLabel(selectedColor, sizeLabel),
      ...(product.category ? { category: product.category } : {}),
      price: selectedVariant?.price ?? 0,
      quantity: 1,
    }),
  );

  const features = (product.description ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return (
    <ProductDetailLayout
      crumbs={[
        { label: "Termékek", href: "/products" },
        ...(product.category
          ? [{ label: product.category, href: productsCategoryHref(product.category) }]
          : []),
        { label: product.name },
      ]}
      chips={product.category ? [product.category] : []}
      title={product.name}
      price={selectedVariant ? selectedVariant.price : null}
      priceNote={sizeLabel ? `${sizeLabel} méret` : undefined}
      photo={
        <ProductDetailPhoto
          imageUrl={shownImageUrl}
          alt={product.name}
          fit="cover"
          popular={popular}
          views={views}
          activeView={views.some((v) => v.key === view) ? view : "main"}
          onViewChange={setView}
        />
      }
      features={features}
      docs={[]}
      facts={DETAIL_FACTS}
      process={
        product.mockupType
          ? {
              title: `Így készül a ${processNoun(product.category)}`,
              steps: [
                // Only the choices this product offers.
                photo
                  ? "Méret kiválasztása"
                  : colors.length > 1 && sizesForColor.length > 1
                  ? "Szín és méret kiválasztása"
                  : colors.length > 1
                    ? "Szín kiválasztása"
                    : sizesForColor.length > 1
                      ? "Méret kiválasztása"
                      : "Termék kiválasztása",
                photo ? "Kép feltöltése és elrendezése a Tervezőben" : "Tervezés a Tervezőben",
                "Gyártás és szállítás",
              ],
            }
          : undefined
      }
    >
      {colors.length > 1 && (
        <div className="mb-5">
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

      <OptionLabel
        label="Méret"
        aside={
          photoSize ? (
            <span className={OPTION_ASIDE_CLASS}>{photoSizeDetail(photoSize)}</span>
          ) : undefined
        }
      />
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
      {orderFormSizes.length > 0 && (
        <p className="mt-1.5 text-[13px] text-muted">
          Nagyobb méret ({orderFormSizes.join(", ")})?{" "}
          <Link href="/megrendelo-lap" className="font-semibold text-brand-blue hover:underline">
            Kérd a megrendelő lapon
          </Link>
        </p>
      )}

      <DetailActions
        addDisabled={!isInStock || !selectedVariant}
        onAddToCart={() => {
          if (!selectedVariant) return;
          const item = {
            source: "local" as const,
            variantId: selectedVariant.id,
            productName: product.name,
            productSlug: product.slug,
            colorName: selectedColor,
            sizeName: selectedSize,
            price: selectedVariant.price,
            imageUrl: selectedVariant.imageUrl ?? product.imageUrl ?? null,
          };
          addItem(item);
          trackAddToCart({
            ...cartItemToTracked(item),
            ...(product.category ? { category: product.category } : {}),
          });
          router.push("/cart");
        }}
        // Only for products that have a designer mockup
        designerHref={product.mockupType ? designerUrl : null}
        // A photo product is the customer's picture: no plain add to cart, no motifs.
        designRequired={photo !== null}
        designDisabled={!isInStock || !selectedVariant}
        motifsHref={photo ? null : motifsUrl}
      />
    </ProductDetailLayout>
  );
}
