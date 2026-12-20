"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { localItemId, malfiniItemId } from "@/lib/analytics/items";
import { trackDesignerOpen } from "@/lib/analytics/track";
import { useTrackOnce } from "@/lib/analytics/useTrackOnce";
import DesignerCanvas, { type DesignerCanvasRef } from "./DesignerCanvas";
import DesignerWorkbench, {
  DesignerCheckout,
  DesignerProductHeader,
} from "./DesignerWorkbench";
import PhotoDesignerLayout from "./PhotoDesignerLayout";
import {
  SAVE_ERROR,
  ScaledCanvasWrapper,
  StageSwitches,
  insertClipart,
  productPickerHref,
  saveDesign,
  useActiveText,
  useCartLineEdit,
  useImageUpload,
  type InitialClipart,
} from "./designerShared";
import {
  OPTION_ASIDE_CLASS,
  OptionLabel,
  StockLine,
  sizeClass,
  swatchClass,
} from "@/components/shop/ProductDetailLayout";
import type { PrintFees } from "@/lib/pricing/printFee";
import { COLOR_MAP } from "@/lib/utils/colors";
import { getMockupConfig } from "@/lib/designer/mockupConfig";
import { isPhotoProduct } from "@/lib/designer/photoTemplates";
import { sortLocalSizes } from "@/lib/shop/localSizes";
import { templateGeometry } from "@/lib/designer/templates";
import { buildColoredDataUrl } from "@/lib/designer/colorUtils";
import {
  getProductDesignConfig,
  malfiniCategoryLabel,
} from "@/lib/malfini/categoryConfig";
import { GENDER_LABELS } from "@/lib/malfini/genderLabels";
import { malfiniSizeLabel, sortNomenclatures } from "@/lib/malfini/sizeOrder";
import type { ProductWithVariants } from "@/lib/services/product";
import type {
  MalfiniProduct,
  MalfiniVariant,
  MalfiniNomenclature,
} from "@/lib/malfini/types";

export type { InitialClipart };

// ── Props ─────────────────────────────────────────────────────────────────────

export type LocalProps = {
  source: "local";
  product: ProductWithVariants;
  initialColor: string;
  initialSize: string;
  // Per-object print fees from the admin pricing settings. Shown to the customer;
  // the checkout recomputes the charge from the saved design.
  printFees: PrintFees;
  initialClipart?: InitialClipart;
  // The cart line's design being edited (/designer?design=<id>).
  editDesignId?: string;
};

type MalfiniProps = {
  source: "malfini";
  malfiniProduct: MalfiniProduct;
  initialVariant: MalfiniVariant;
  initialNomenclature: MalfiniNomenclature;
  priceMap: Record<string, number>;
  availabilityMap: Record<string, number>;
  printFees: PrintFees;
  initialClipart?: InitialClipart;
  editDesignId?: string;
};

type DesignerLayoutProps = LocalProps | MalfiniProps;

export default function DesignerLayout(props: DesignerLayoutProps) {
  if (props.source === "malfini") return <MalfiniDesignerLayout {...props} />;
  // Canvas prints and puzzles: a size and orientation of their own, no colour.
  if (isPhotoProduct(props.product.mockupType)) return <PhotoDesignerLayout {...props} />;
  return <LocalDesignerLayout {...props} />;
}

// ── Local mode ────────────────────────────────────────────────────────────────

function LocalDesignerLayout({
  product,
  initialColor,
  initialSize,
  printFees,
  initialClipart,
  editDesignId,
}: LocalProps) {
  const router = useRouter();

  // The designer page redirects unless the product has a valid template, so
  // getMockupConfig is non-null here.
  const mockupConfig = getMockupConfig(product.mockupType ?? null)!;
  const geometry = templateGeometry(mockupConfig);

  const availableColors = Array.from(
    new Set(product.variants.map((v) => v.color))
  ).map((name) => ({ name, hex: COLOR_MAP[name] ?? "#9ca3af" }));

  // Per-colour product photo shown under the canvas — sourced from the DB
  // (variant.imageUrl), same as the storefront.
  const colorImages: Record<string, string> = {};
  for (const v of product.variants) {
    if (v.imageUrl && !colorImages[v.color]) colorImages[v.color] = v.imageUrl;
  }

  const [shirtColorName, setShirtColorName] = useState(initialColor);
  const shirtColorHex = COLOR_MAP[shirtColorName] ?? "#9ca3af";

  const [side, setSide] = useState<"front" | "back">("front");
  const [hasClipartsWithDark, setHasClipartsWithDark] = useState(false);
  const [showDark, setShowDark] = useState(false);
  const [preview, setPreview] = useState(false);

  const sizesForColor = sortLocalSizes(
    product.variants.filter((v) => v.color === shirtColorName).map((v) => v.size),
    product.mockupType
  );

  const [selectedSize, setSelectedSize] = useState(initialSize);

  const selectedVariant =
    product.variants.find(
      (v) => v.color === shirtColorName && v.size === selectedSize
    ) ?? null;
  const isInStock = selectedVariant ? selectedVariant.stock > 0 : false;

  const [printFee, setPrintFee] = useState(0);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [addToCartError, setAddToCartError] = useState<string | null>(null);

  const canvasRef = useRef<DesignerCanvasRef>(null);
  const upload = useImageUpload(canvasRef);
  const text = useActiveText(canvasRef);

  useTrackOnce(product.slug, () =>
    trackDesignerOpen({ id: localItemId(product.slug), name: product.name })
  );
  const edit = useCartLineEdit(canvasRef, editDesignId, setShowDark);

  // Static PNG mockups (colorReplaceable === false) are used directly as imageUrl.
  // SVG mockups are fetched and color-replaced via buildColoredDataUrl.
  const isColorReplaceable = mockupConfig.colorReplaceable !== false;

  const [imageUrl, setImageUrl] = useState<string>(
    !isColorReplaceable
      ? (mockupConfig.svgPaths[side] ?? mockupConfig.svgPaths.front)
      : ""
  );
  const svgCacheRef = useRef<Partial<Record<"front" | "back", string>>>({});

  useEffect(() => {
    if (!isColorReplaceable) {
      setImageUrl(mockupConfig.svgPaths[side] ?? mockupConfig.svgPaths.front);
      return;
    }
    let cancelled = false;
    const svgPath = mockupConfig.svgPaths[side] ?? mockupConfig.svgPaths.front;

    const load = async () => {
      if (!svgCacheRef.current[side]) {
        const res = await fetch(svgPath);
        svgCacheRef.current[side] = await res.text();
      }
      if (!cancelled) {
        setImageUrl(
          buildColoredDataUrl(svgCacheRef.current[side]!, shirtColorHex)
        );
      }
    };
    load().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [side, shirtColorHex]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleColorChange(name: string) {
    setShirtColorName(name);
    const firstSize =
      product.variants.find((v) => v.color === name)?.size ?? "";
    setSelectedSize(firstSize);
  }

  async function handleAddToCart() {
    if (!selectedVariant || !isInStock || isAddingToCart) return;
    setIsAddingToCart(true);
    setAddToCartError(null);

    try {
      // The side on screen uses the mockup as shown; the other side its template file.
      // (Local templates are single-sided today, so the other side is never drawn.)
      const design = await saveDesign(
        canvasRef,
        {
          front: side === "front" ? imageUrl : mockupConfig.svgPaths.front,
          back:
            side === "back"
              ? imageUrl
              : (mockupConfig.svgPaths.back ?? mockupConfig.svgPaths.front),
        },
        editDesignId
      );
      edit.commit({
        source: "local",
        variantId: selectedVariant.id,
        productName: product.name,
        productSlug: product.slug,
        colorName: shirtColorName,
        sizeName: selectedSize,
        price: selectedVariant.price,
        printFee: printFee > 0 ? printFee : undefined,
        imageUrl: product.imageUrl ?? null,
        previewUrl: design.previewUrl ?? undefined,
        designId: design.id,
      });

      router.push("/cart");
    } catch {
      setAddToCartError(SAVE_ERROR);
    } finally {
      setIsAddingToCart(false);
    }
  }

  const photo = colorImages[shirtColorName] ?? product.imageUrl ?? null;
  // A single size (a mug) is no choice: no size note on the price line or the stock.
  const sizeNote = sizesForColor.length > 1 ? selectedSize : "";

  return (
    <>
      {upload.fileInput}
      <DesignerWorkbench
        productPickerHref={productPickerHref(initialClipart)}
        onClipartSelect={(svgUrl, darkSvgUrl) =>
          insertClipart(canvasRef, showDark, svgUrl, darkSvgUrl)
        }
        onAddText={() => canvasRef.current?.addText()}
        upload={upload}
        onToolUse={() => setPreview(false)}
        stageTop={
          <StageSwitches
            hasSides={Boolean(mockupConfig.hasSides)}
            side={side}
            onSideChange={setSide}
            hasDarkCliparts={hasClipartsWithDark}
            showDark={showDark}
            onDarkChange={(dark) => {
              setShowDark(dark);
              canvasRef.current?.swapClipartVariants(dark);
            }}
            preview={preview}
            onPreviewChange={setPreview}
          />
        }
        canvas={
          <ScaledCanvasWrapper canvasHeight={geometry.canvasHeight}>
            <DesignerCanvas
              ref={canvasRef}
              imageUrl={imageUrl}
              side={side}
              printArea={geometry.printArea}
              printAreaCm={geometry.printAreaCm}
              printFees={printFees}
              onActiveTextChange={text.handleActiveTextChange}
              onPrintFeeChange={setPrintFee}
              onDarkClipartChange={setHasClipartsWithDark}
              preview={preview}
              onReady={() => {
                if (editDesignId) {
                  void edit.load();
                } else if (initialClipart) {
                  insertClipart(canvasRef, showDark, initialClipart.svgUrl, initialClipart.darkSvgUrl);
                }
              }}
              canvasHeight={geometry.canvasHeight}
              mockupSize={mockupConfig.mockupSize}
            />
          </ScaledCanvasWrapper>
        }
        // The flat print template alone does not show the product: its photo, in the
        // chosen colour, goes under it.
        stageBelow={
          colorImages[shirtColorName] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={colorImages[shirtColorName]}
              alt={`${product.name} – ${shirtColorName}`}
              className="mx-auto mb-2 max-h-60 max-w-full rounded-2xl object-contain"
            />
          ) : undefined
        }
        textToolbar={text.toolbar}
        side={
          <>
            <DesignerProductHeader
              changeHref={productPickerHref(initialClipart)}
              name={product.name}
              subtitle={product.category ?? ""}
              imageUrl={photo}
            />

            <div>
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
              {selectedVariant && <StockLine inStock={isInStock} sizeLabel={sizeNote} />}
            </div>

            {availableColors.length > 1 && (
              <div>
                <OptionLabel
                  label="Szín"
                  aside={<span className={OPTION_ASIDE_CLASS}>{shirtColorName}</span>}
                />
                <div className="flex flex-wrap gap-2">
                  {availableColors.map(({ name, hex }) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => handleColorChange(name)}
                      aria-label={name}
                      aria-pressed={name === shirtColorName}
                      title={name}
                      style={{ backgroundColor: hex }}
                      className={swatchClass(name === shirtColorName)}
                    />
                  ))}
                </div>
              </div>
            )}

            <DesignerCheckout
              productLabel={sizeNote ? `${product.name}, ${sizeNote}` : product.name}
              price={selectedVariant?.price ?? null}
              printFee={printFee}
              error={addToCartError}
              disabled={!isInStock || !selectedVariant || isAddingToCart}
              isSaving={isAddingToCart}
              onAddToCart={handleAddToCart}
              isEditing={edit.isEditing}
              notice={edit.notice}
            />
          </>
        }
      />
    </>
  );
}

// ── Malfini mode ─────────────────────────────────────────────────────────────

function MalfiniDesignerLayout({
  malfiniProduct,
  initialVariant,
  initialNomenclature,
  priceMap,
  availabilityMap,
  printFees,
  initialClipart,
  editDesignId,
}: MalfiniProps) {
  const router = useRouter();

  // Non-null: the designer page only routes here for products that have a designer
  // config (getProductDesignConfig).
  const template = getProductDesignConfig(malfiniProduct)!;
  const geometry = templateGeometry(template);

  const [selectedVariant, setSelectedVariant] =
    useState<MalfiniVariant>(initialVariant);
  const [selectedNomenclature, setSelectedNomenclature] =
    useState<MalfiniNomenclature | null>(initialNomenclature);
  const [side, setSide] = useState<"front" | "back">("front");
  const [hasClipartsWithDark, setHasClipartsWithDark] = useState(false);
  const [showDark, setShowDark] = useState(false);
  const [preview, setPreview] = useState(false);
  const [printFee, setPrintFee] = useState(0);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [addToCartError, setAddToCartError] = useState<string | null>(null);

  const canvasRef = useRef<DesignerCanvasRef>(null);
  const upload = useImageUpload(canvasRef);
  const text = useActiveText(canvasRef);

  useTrackOnce(malfiniProduct.code, () =>
    trackDesignerOpen({
      id: malfiniItemId(malfiniProduct.code),
      name: malfiniProduct.name,
    })
  );
  const edit = useCartLineEdit(canvasRef, editDesignId, setShowDark);

  // Compute imageUrl directly from variant image data — no async work needed.
  // Fall back to front image if back is requested but unavailable.
  const viewCode = side === "front" ? "a" : "b";
  const imageUrl =
    selectedVariant.images.find((i) => i.viewCode === viewCode)?.link ??
    selectedVariant.images.find((i) => i.viewCode === "a")?.link ??
    "";
  const frontImage =
    selectedVariant.images.find((i) => i.viewCode === "a")?.link ?? null;
  const backImage =
    selectedVariant.images.find((i) => i.viewCode === "b")?.link ?? frontImage;

  // Only variants with a front image are offered.
  const colorVariants = malfiniProduct.variants.filter((v) =>
    v.images.some((i) => i.viewCode === "a")
  );

  const sortedNomenclatures = sortNomenclatures(selectedVariant.nomenclatures);

  const selectedSku = selectedNomenclature?.productSizeCode ?? "";
  const price = priceMap[selectedSku] ?? 0;
  const stock = availabilityMap[selectedSku] ?? 0;
  const isInStock = stock > 0;
  const sizeLabel = selectedNomenclature
    ? malfiniSizeLabel(selectedNomenclature.sizeName)
    : "";

  function handleColorChange(variantCode: string) {
    const newVariant = malfiniProduct.variants.find(
      (v) => v.code === variantCode
    );
    if (!newVariant) return;
    setSelectedVariant(newVariant);
    setSelectedNomenclature(
      sortNomenclatures(newVariant.nomenclatures)[0] ?? null
    );
  }

  async function handleAddToCart() {
    if (!selectedNomenclature || !isInStock || isAddingToCart) return;
    setIsAddingToCart(true);
    setAddToCartError(null);

    try {
      const design = await saveDesign(
        canvasRef,
        { front: frontImage ?? "", back: backImage ?? "" },
        editDesignId
      );
      edit.commit({
        source: "malfini",
        productSizeCode: selectedNomenclature.productSizeCode,
        productCode: malfiniProduct.code,
        productName: malfiniProduct.name,
        colorName: selectedVariant.name,
        sizeName: malfiniSizeLabel(selectedNomenclature.sizeName),
        price,
        printFee: printFee > 0 ? printFee : undefined,
        // The front photo, whichever side is on screen: the fallback when there is no
        // preview picture.
        imageUrl: frontImage,
        previewUrl: design.previewUrl ?? undefined,
        designId: design.id,
      });

      router.push("/cart");
    } catch {
      setAddToCartError(SAVE_ERROR);
    } finally {
      setIsAddingToCart(false);
    }
  }

  const subtitle = [
    malfiniProduct.code,
    malfiniProduct.genderCode ? GENDER_LABELS[malfiniProduct.genderCode] : undefined,
    malfiniCategoryLabel(malfiniProduct),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      {upload.fileInput}
      <DesignerWorkbench
        productPickerHref={productPickerHref(initialClipart)}
        onClipartSelect={(svgUrl, darkSvgUrl) =>
          insertClipart(canvasRef, showDark, svgUrl, darkSvgUrl)
        }
        onAddText={() => canvasRef.current?.addText()}
        upload={upload}
        onToolUse={() => setPreview(false)}
        stageTop={
          <StageSwitches
            hasSides={Boolean(template.hasSides)}
            side={side}
            onSideChange={setSide}
            hasDarkCliparts={hasClipartsWithDark}
            showDark={showDark}
            onDarkChange={(dark) => {
              setShowDark(dark);
              canvasRef.current?.swapClipartVariants(dark);
            }}
            preview={preview}
            onPreviewChange={setPreview}
          />
        }
        canvas={
          <ScaledCanvasWrapper canvasHeight={geometry.canvasHeight}>
            <DesignerCanvas
              ref={canvasRef}
              imageUrl={imageUrl}
              side={side}
              printArea={geometry.printArea}
              printAreaCm={geometry.printAreaCm}
              printFees={printFees}
              onActiveTextChange={text.handleActiveTextChange}
              onPrintFeeChange={setPrintFee}
              onDarkClipartChange={setHasClipartsWithDark}
              preview={preview}
              onReady={() => {
                if (editDesignId) {
                  void edit.load();
                } else if (initialClipart) {
                  insertClipart(canvasRef, showDark, initialClipart.svgUrl, initialClipart.darkSvgUrl);
                }
              }}
              canvasHeight={geometry.canvasHeight}
              mockupSize={template.mockupSize}
            />
          </ScaledCanvasWrapper>
        }
        textToolbar={text.toolbar}
        side={
          <>
            <DesignerProductHeader
              changeHref={productPickerHref(initialClipart)}
              name={malfiniProduct.name}
              subtitle={subtitle}
              imageUrl={frontImage}
            />

            <div>
              <OptionLabel label="Méret" />
              <div className="flex flex-wrap gap-2">
                {sortedNomenclatures.map((nom) => {
                  const nomInStock =
                    (availabilityMap[nom.productSizeCode] ?? 0) > 0;
                  const isSelected =
                    nom.productSizeCode === selectedNomenclature?.productSizeCode;
                  return (
                    <button
                      key={nom.productSizeCode}
                      type="button"
                      onClick={() => setSelectedNomenclature(nom)}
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
              {selectedNomenclature && <StockLine inStock={isInStock} sizeLabel={sizeLabel} />}
            </div>

            <div>
              <OptionLabel
                label="Szín"
                aside={<span className={OPTION_ASIDE_CLASS}>{selectedVariant.name}</span>}
              />
              <div className="flex flex-wrap gap-2">
                {colorVariants.map((variant) => {
                  const isSelected = selectedVariant.code === variant.code;
                  return (
                    <button
                      key={variant.code}
                      type="button"
                      onClick={() => handleColorChange(variant.code)}
                      aria-label={variant.name}
                      aria-pressed={isSelected}
                      title={variant.name}
                      className={swatchClass(isSelected)}
                    >
                      {/* Malfini colour swatches are icon images, not hex */}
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

            <DesignerCheckout
              productLabel={sizeLabel ? `${malfiniProduct.name}, ${sizeLabel}` : malfiniProduct.name}
              price={price}
              printFee={printFee}
              error={addToCartError}
              disabled={!isInStock || !selectedNomenclature || isAddingToCart}
              isSaving={isAddingToCart}
              onAddToCart={handleAddToCart}
              isEditing={edit.isEditing}
              notice={edit.notice}
            />
          </>
        }
      />
    </>
  );
}
