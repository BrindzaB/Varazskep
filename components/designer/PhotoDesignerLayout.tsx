"use client";

// The designer for photo products (canvas print, puzzle): a size and an orientation
// instead of a colour, a generated product mockup, the photo tools (Kitöltés / Teljes kép)
// and the print quality badge. The printing is part of the product price.
//
// The canvas is built for one size and orientation (its print area and height are fixed
// at init), so changing either mounts a new canvas: the design is carried over and laid
// out again on the new print area (DesignerCanvas.loadDesign).

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { localItemId } from "@/lib/analytics/items";
import { trackDesignerOpen } from "@/lib/analytics/track";
import { useTrackOnce } from "@/lib/analytics/useTrackOnce";
import DesignerCanvas, {
  type DesignerCanvasRef,
  type PhotoDesignState,
  type SavedDesign,
} from "./DesignerCanvas";
import DesignerWorkbench, {
  DesignerCheckout,
  DesignerProductHeader,
  SegmentedSwitch,
} from "./DesignerWorkbench";
import PhotoImageToolbar from "./PhotoImageToolbar";
import PhotoQualityBadge from "./PhotoQualityBadge";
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
} from "./designerShared";
import type { LocalProps } from "./DesignerLayout";
import {
  OPTION_ASIDE_CLASS,
  OptionLabel,
  StockLine,
  sizeClass,
} from "@/components/shop/ProductDetailLayout";
import {
  ORIENTATIONS,
  ORIENTATION_LABELS,
  getPhotoProduct,
  isOrientation,
  isShopSize,
  photoMockupDataUrl,
  photoTemplate,
  type Orientation,
} from "@/lib/designer/photoTemplates";
import { photoSizeDetail } from "@/lib/designer/photoQuality";
import { templateGeometry } from "@/lib/designer/templates";
import { sortLocalSizes } from "@/lib/shop/localSizes";

const EMPTY_DESIGN_NOTICE = "Tölts fel egy képet, és máris a kosárba teheted.";

export default function PhotoDesignerLayout({
  product,
  initialColor,
  initialSize,
  printFees,
  initialClipart,
  editDesignId,
}: LocalProps) {
  const router = useRouter();

  // DesignerLayout routes here only for photo products, and the designer page only
  // passes a size sold in the webshop.
  const mockupType = product.mockupType ?? "";
  const config = getPhotoProduct(mockupType)!;

  // Photo products have no colour choice: the product's (first) colour is used.
  const colorName = initialColor;
  const shopVariants = product.variants.filter(
    (v) => v.color === colorName && isShopSize(mockupType, v.size)
  );
  const sizes = sortLocalSizes(
    shopVariants.map((v) => v.size),
    mockupType
  );
  // The sizes this product has that are sold only through the order form (A1, A0, A3+).
  const orderFormSizes = config.sizes
    .filter((s) => s.channel === "orderForm")
    .filter((s) => product.variants.some((v) => v.size === s.key))
    .map((s) => s.key);

  const [size, setSize] = useState(initialSize);
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const template = photoTemplate(mockupType, size, orientation)!;
  const geometry = templateGeometry(template);
  const mockupUrl = photoMockupDataUrl(template);
  const sizeInfo = config.sizes.find((s) => s.key === size);

  const selectedVariant = shopVariants.find((v) => v.size === size) ?? null;
  const isInStock = selectedVariant ? selectedVariant.stock > 0 : false;

  const [hasClipartsWithDark, setHasClipartsWithDark] = useState(false);
  const [showDark, setShowDark] = useState(false);
  const [preview, setPreview] = useState(false);
  const [showPuzzleLines, setShowPuzzleLines] = useState(true);
  const [isImageSelected, setIsImageSelected] = useState(false);
  const [design, setDesign] = useState<PhotoDesignState>({ objectCount: 0, minDpi: null });
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [addToCartError, setAddToCartError] = useState<string | null>(null);

  const canvasRef = useRef<DesignerCanvasRef>(null);
  // The design taken off the old canvas when the size or orientation changes; the new
  // canvas loads it once it is ready.
  const carryRef = useRef<SavedDesign | null>(null);
  // The first canvas loads the cart line / motif; a remounted one only its carried design.
  const startedRef = useRef(false);

  const upload = useImageUpload(canvasRef);
  const text = useActiveText(canvasRef);

  useTrackOnce(product.slug, () =>
    trackDesignerOpen({ id: localItemId(product.slug), name: product.name })
  );

  // Editing a cart line: the saved design carries its orientation. A different one
  // than on screen means another canvas — switch to it and let it load the design.
  const edit = useCartLineEdit(canvasRef, editDesignId, setShowDark, async (saved) => {
    if (isOrientation(saved.orientation) && saved.orientation !== orientation) {
      carryRef.current = saved;
      setOrientation(saved.orientation);
      return null;
    }
    return canvasRef.current?.loadDesign(saved) ?? null;
  });

  function changeLayout(next: { size?: string; orientation?: Orientation }) {
    const nextSize = next.size ?? size;
    const nextOrientation = next.orientation ?? orientation;
    if (nextSize === size && nextOrientation === orientation) return;
    const current = canvasRef.current?.getCanvasJson() as SavedDesign | undefined;
    carryRef.current = current && (current.front?.length ?? 0) > 0 ? current : null;
    setIsImageSelected(false);
    setSize(nextSize);
    setOrientation(nextOrientation);
  }

  function handleCanvasReady() {
    const carried = carryRef.current;
    if (carried) {
      carryRef.current = null;
      void canvasRef.current?.loadDesign(carried).then((r) => {
        if (r.showsDark) setShowDark(true);
      });
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    if (editDesignId) {
      void edit.load();
    } else if (initialClipart) {
      insertClipart(canvasRef, showDark, initialClipart.svgUrl, initialClipart.darkSvgUrl);
    }
  }

  const isEmpty = design.objectCount === 0;

  async function handleAddToCart() {
    if (!selectedVariant || !isInStock || isEmpty || isAddingToCart) return;
    setIsAddingToCart(true);
    setAddToCartError(null);

    try {
      const saved = await saveDesign(
        canvasRef,
        { front: mockupUrl, back: mockupUrl },
        editDesignId
      );
      edit.commit({
        source: "local",
        variantId: selectedVariant.id,
        productName: product.name,
        productSlug: product.slug,
        colorName,
        // The variant's size key ("A4"): the cart's edit link finds the variant by it.
        sizeName: size,
        price: selectedVariant.price,
        imageUrl: product.imageUrl ?? null,
        previewUrl: saved.previewUrl ?? undefined,
        designId: saved.id,
      });
      router.push("/cart");
    } catch {
      setAddToCartError(SAVE_ERROR);
    } finally {
      setIsAddingToCart(false);
    }
  }

  const productPhoto =
    selectedVariant?.imageUrl ?? product.imageUrl ?? null;
  const imageToolbar = isImageSelected ? (
    <PhotoImageToolbar
      onFit={(mode) => canvasRef.current?.fitActiveImage(mode)}
      onDelete={() => canvasRef.current?.deleteActive()}
    />
  ) : null;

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
            hasSides={false}
            side="front"
            onSideChange={() => undefined}
            hasDarkCliparts={hasClipartsWithDark}
            showDark={showDark}
            onDarkChange={(dark) => {
              setShowDark(dark);
              canvasRef.current?.swapClipartVariants(dark);
            }}
            preview={preview}
            onPreviewChange={setPreview}
            extra={
              config.overlay === "puzzle" && !preview ? (
                <SegmentedSwitch
                  label="Puzzle-darabok"
                  value={showPuzzleLines ? "on" : "off"}
                  onChange={(v) => setShowPuzzleLines(v === "on")}
                  options={[
                    { value: "on", label: "Darabokkal" },
                    { value: "off", label: "Nélküle" },
                  ]}
                />
              ) : undefined
            }
          />
        }
        canvas={
          <ScaledCanvasWrapper canvasHeight={geometry.canvasHeight}>
            <DesignerCanvas
              // A new canvas per size and orientation (see the file comment).
              key={`${size}-${orientation}`}
              ref={canvasRef}
              imageUrl={mockupUrl}
              side="front"
              printArea={geometry.printArea}
              printAreaCm={geometry.printAreaCm}
              printFees={printFees}
              onActiveTextChange={text.handleActiveTextChange}
              onActiveImageChange={setIsImageSelected}
              onPhotoStateChange={setDesign}
              onDarkClipartChange={setHasClipartsWithDark}
              preview={preview}
              onReady={handleCanvasReady}
              canvasHeight={geometry.canvasHeight}
              mockupSize={template.mockupSize}
              photo={template}
              showPuzzleLines={showPuzzleLines}
            />
          </ScaledCanvasWrapper>
        }
        stageBelow={
          selectedVariant?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selectedVariant.imageUrl}
              alt={product.name}
              className="mx-auto mb-2 max-h-60 max-w-full rounded-2xl object-contain"
            />
          ) : undefined
        }
        textToolbar={text.toolbar ?? imageToolbar}
        side={
          <>
            <DesignerProductHeader
              changeHref={productPickerHref(initialClipart)}
              name={product.name}
              subtitle={product.category ?? ""}
              imageUrl={productPhoto}
            />

            <div>
              <OptionLabel
                label="Méret"
                aside={
                  sizeInfo ? (
                    <span className={OPTION_ASIDE_CLASS}>{photoSizeDetail(sizeInfo, orientation)}</span>
                  ) : undefined
                }
              />
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => changeLayout({ size: s })}
                    aria-pressed={s === size}
                    className={sizeClass(s === size)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {selectedVariant && <StockLine inStock={isInStock} sizeLabel={size} />}
              {orderFormSizes.length > 0 && (
                <p className="mt-1.5 text-[13px] text-muted">
                  Nagyobb méret ({orderFormSizes.join(", ")})?{" "}
                  <Link
                    href="/megrendelo-lap"
                    className="font-semibold text-brand-blue hover:underline"
                  >
                    Kérd a megrendelő lapon
                  </Link>
                </p>
              )}
            </div>

            <div>
              <OptionLabel label="Tájolás" />
              <div className="flex flex-wrap gap-2">
                {ORIENTATIONS.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => changeLayout({ orientation: o })}
                    aria-pressed={o === orientation}
                    className={sizeClass(o === orientation)}
                  >
                    {ORIENTATION_LABELS[o]}
                  </button>
                ))}
              </div>
            </div>

            {design.minDpi !== null && <PhotoQualityBadge dpi={design.minDpi} />}

            <DesignerCheckout
              productLabel={`${product.name}, ${size}`}
              price={selectedVariant?.price ?? null}
              printFee={0}
              printIncluded
              error={addToCartError}
              disabled={!isInStock || !selectedVariant || isEmpty || isAddingToCart}
              isSaving={isAddingToCart}
              onAddToCart={handleAddToCart}
              isEditing={edit.isEditing}
              notice={edit.notice ?? (isEmpty ? EMPTY_DESIGN_NOTICE : null)}
            />
          </>
        }
      />
    </>
  );
}
