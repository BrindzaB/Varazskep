"use client";

import {
  type ChangeEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { cartItemToTracked, localItemId, malfiniItemId } from "@/lib/analytics/items";
import { trackAddToCart, trackDesignerOpen } from "@/lib/analytics/track";
import { useTrackOnce } from "@/lib/analytics/useTrackOnce";
import DesignerCanvas, {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  type DesignerCanvasRef,
  type SavedDesign,
} from "./DesignerCanvas";
import DesignerWorkbench, {
  DesignerCheckout,
  DesignerProductHeader,
  PreviewToggle,
  SegmentedSwitch,
  type WorkbenchUpload,
} from "./DesignerWorkbench";
import TextToolbar, {
  DEFAULT_TEXT_FONT,
  DEFAULT_TEXT_COLOR,
} from "./TextToolbar";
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
import { templateGeometry } from "@/lib/designer/templates";
import { buildColoredDataUrl } from "@/lib/designer/colorUtils";
import {
  getProductDesignConfig,
  malfiniCategoryLabel,
} from "@/lib/malfini/categoryConfig";
import { GENDER_LABELS } from "@/lib/malfini/genderLabels";
import { malfiniSizeLabel, sortNomenclatures } from "@/lib/malfini/sizeOrder";
import { useCartStore, type CartItem } from "@/lib/cart/cartStore";
import type { ProductWithVariants } from "@/lib/services/product";
import type {
  MalfiniProduct,
  MalfiniVariant,
  MalfiniNomenclature,
} from "@/lib/malfini/types";

// ── Canvas scaling wrapper ────────────────────────────────────────────────────
// Phones and tablets: shrinks the canvas to the container's width (never above 1:1).
// Desktop (lg+, the full-window workbench): the wrapper fills the stage and the canvas is
// scaled to fit both its width and height, up to MAX_CANVAS_SCALE. Only the on-screen
// size changes: the canvas keeps its 500px coordinates, and DesignerCanvas renders at a
// higher pixel ratio so the enlarged view stays sharp.
// Uses ResizeObserver so it reacts to layout changes without a window resize listener.
const MAX_CANVAS_SCALE = 2;
const FILL_QUERY = "(min-width: 1024px)";

function ScaledCanvasWrapper({
  children,
  canvasHeight = CANVAS_HEIGHT,
}: {
  children: ReactNode;
  canvasHeight?: number;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: CANVAS_WIDTH, height: canvasHeight });
  const [fill, setFill] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia(FILL_QUERY);
    const update = () => setFill(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const scale = fill
    ? Math.max(
        0.1,
        Math.min(box.width / CANVAS_WIDTH, box.height / canvasHeight, MAX_CANVAS_SCALE),
      )
    : Math.min(1, box.width / CANVAS_WIDTH);
  // margin: auto doesn't center an element wider than its container — compute the
  // offsets explicitly so the scaled canvas is always perfectly centered.
  const offsetX = (box.width - CANVAS_WIDTH * scale) / 2;
  const offsetY = fill ? Math.max(0, (box.height - canvasHeight * scale) / 2) : 0;

  return (
    <div
      ref={wrapperRef}
      className={fill ? "absolute inset-x-0 inset-y-4 overflow-hidden" : "w-full overflow-hidden"}
      style={fill ? undefined : { height: canvasHeight * scale }}
    >
      <div
        style={{
          transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
          transformOrigin: "top left",
          width: CANVAS_WIDTH,
        }}
      >
        {children}
      </div>
    </div>
  );
}

// ── Shared designer behaviour ─────────────────────────────────────────────────
// Everything both product sources do the same way: image upload, design saving,
// clipart insertion and the controls around the canvas.

// Uploads a customer image (picked or dropped) and places it on the canvas.
function useImageUpload(
  canvasRef: RefObject<DesignerCanvasRef | null>
): WorkbenchUpload & { fileInput: ReactNode } {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadFile(file: File): Promise<boolean> {
    setIsUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/designs/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? "Upload failed");
      }
      const { url } = (await res.json()) as { url: string };
      await canvasRef.current?.addImage(url);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "A feltöltés sikertelen.");
      return false;
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input so the same file can be re-selected if needed
    e.target.value = "";
    if (file) void uploadFile(file);
  }

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp"
      className="hidden"
      onChange={handleFileChange}
    />
  );

  return {
    isUploading,
    error,
    pick: () => fileInputRef.current?.click(),
    uploadFile,
    fileInput,
  };
}

// Saves the canvas (both sides + preview image) and returns the design's id and the
// URL of its preview image — the picture the cart shows (null if none could be made).
// `mockups` is each side's mockup image, for drawing the side that is not on screen.
// Editing a cart line (`editDesignId`) overwrites that design instead of adding one; the
// server answers with a new id if it could not (the design was ordered or expired).
async function saveDesign(
  canvasRef: RefObject<DesignerCanvasRef | null>,
  mockups: Record<"front" | "back", string>,
  editDesignId: string | undefined
): Promise<{ id: string; previewUrl: string | null }> {
  const canvasData = canvasRef.current?.getCanvasJson() ?? {
    front: [],
    back: [],
  };
  const previewDataUrl =
    (await canvasRef.current?.getPreviewDataUrl(mockups)) ?? null;
  const res = await fetch(
    editDesignId ? `/api/designs/${encodeURIComponent(editDesignId)}` : "/api/designs",
    {
      method: editDesignId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ canvasJson: canvasData, previewDataUrl }),
    }
  );
  if (!res.ok) throw new Error("Design save failed");
  return (await res.json()) as { id: string; previewUrl: string | null };
}

// Inserts a clipart in whichever variant the light/dark toggle currently shows, so a newly
// added motif matches the active mode. Falls back to the light variant when the clipart has
// no dark version.
function insertClipart(
  canvasRef: RefObject<DesignerCanvasRef | null>,
  showDark: boolean,
  svgUrl: string,
  darkSvgUrl: string | null
) {
  const displayUrl = showDark && darkSvgUrl ? darkSvgUrl : svgUrl;
  canvasRef.current?.addClipart(displayUrl, svgUrl, darkSvgUrl);
}

// The switches above the canvas: Elöl / Hátul where the product has two printable
// sides, Világos / Sötét alap once a motif with a dark variant is on the design, and the
// Előnézet toggle.
function StageSwitches({
  hasSides,
  side,
  onSideChange,
  hasDarkCliparts,
  showDark,
  onDarkChange,
  preview,
  onPreviewChange,
}: {
  hasSides: boolean;
  side: "front" | "back";
  onSideChange: (side: "front" | "back") => void;
  hasDarkCliparts: boolean;
  showDark: boolean;
  onDarkChange: (dark: boolean) => void;
  preview: boolean;
  onPreviewChange: (preview: boolean) => void;
}) {
  return (
    <>
      {hasSides ? (
        <SegmentedSwitch
          label="Oldal"
          value={side}
          onChange={onSideChange}
          options={[
            { value: "front", label: "Elöl" },
            { value: "back", label: "Hátul" },
          ]}
        />
      ) : (
        <span />
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {hasDarkCliparts && (
          <SegmentedSwitch
            label="Minták változata"
            value={showDark ? "dark" : "light"}
            onChange={(v) => onDarkChange(v === "dark")}
            options={[
              { value: "light", label: "Világos alap" },
              { value: "dark", label: "Sötét alap" },
            ]}
          />
        )}
        <PreviewToggle on={preview} onChange={onPreviewChange} />
      </div>
    </>
  );
}

const SAVE_ERROR = "Hiba történt a mentés során. Kérem, próbálja újra.";

const EDIT_LOAD_ERROR =
  "A korábbi terv már nem tölthető be. Tervezd meg újra – mentéskor a kosárban lévő tétel frissül.";

// Editing a cart line (/designer?design=<id>, from the cart): loads the saved design onto
// the canvas once it is ready, and on save puts the result in place of that line.
function useCartLineEdit(
  canvasRef: RefObject<DesignerCanvasRef | null>,
  editDesignId: string | undefined,
  onShowsDark: (dark: boolean) => void
) {
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    if (!editDesignId) return;
    try {
      const res = await fetch(`/api/designs/${encodeURIComponent(editDesignId)}`);
      if (!res.ok) throw new Error(`Design load failed: ${res.status}`);
      const { canvasJson } = (await res.json()) as { canvasJson: SavedDesign };
      const loaded = await canvasRef.current?.loadDesign(canvasJson);
      if (loaded?.showsDark) onShowsDark(true);
    } catch (err) {
      console.error(err);
      setNotice(EDIT_LOAD_ERROR);
    }
  }

  // The edited line keeps its place and quantity in the cart; if it was removed
  // meanwhile, the design goes in as a new line.
  function commit(item: Omit<CartItem, "quantity">) {
    const cart = useCartStore.getState();
    if (editDesignId && cart.items.some((i) => i.designId === editDesignId)) {
      // Same line, new design: not a new add to cart.
      cart.replaceItem(editDesignId, item);
    } else {
      cart.addItem(item);
      trackAddToCart(cartItemToTracked(item));
    }
  }

  return { load, commit, notice, isEditing: Boolean(editDesignId) };
}

// A motif chosen on the Minták page (/designer?clipart=<id>): it is on the canvas when the
// designer opens, and changing the product keeps it chosen.
export interface InitialClipart {
  id: string;
  svgUrl: string;
  darkSvgUrl: string | null;
}

// Where "Csere" and the rail's Termék button lead: the product chooser, still carrying the
// motif the design was started from, so swapping the product does not lose it.
function productPickerHref(initialClipart: InitialClipart | undefined): string {
  return initialClipart
    ? `/designer?clipart=${encodeURIComponent(initialClipart.id)}`
    : "/designer";
}

// ── Props ─────────────────────────────────────────────────────────────────────

type LocalProps = {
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
  return <LocalDesignerLayout {...props} />;
}

// Font/colour of the selected text object, mirrored from the canvas for the toolbar.
function useActiveText(canvasRef: RefObject<DesignerCanvasRef | null>) {
  const [isTextSelected, setIsTextSelected] = useState(false);
  const [activeFont, setActiveFont] = useState<string>(DEFAULT_TEXT_FONT);
  const [activeColor, setActiveColor] = useState<string>(DEFAULT_TEXT_COLOR);

  function handleActiveTextChange(
    isText: boolean,
    font: string,
    color: string
  ) {
    setIsTextSelected(isText);
    if (isText) {
      setActiveFont(font);
      setActiveColor(color);
    }
  }

  const toolbar = isTextSelected ? (
    <TextToolbar
      currentFont={activeFont}
      currentColor={activeColor}
      onFontChange={(f) => {
        setActiveFont(f);
        canvasRef.current?.setTextFont(f);
      }}
      onColorChange={(c) => {
        setActiveColor(c);
        canvasRef.current?.setTextColor(c);
      }}
      onDelete={() => canvasRef.current?.deleteActive()}
    />
  ) : null;

  return { handleActiveTextChange, toolbar };
}

// ── Local mode ────────────────────────────────────────────────────────────────

const LOCAL_SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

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

  const sizesForColor = product.variants
    .filter((v) => v.color === shirtColorName)
    .map((v) => v.size)
    .sort((a, b) => LOCAL_SIZE_ORDER.indexOf(a) - LOCAL_SIZE_ORDER.indexOf(b));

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
