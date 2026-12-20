"use client";

// What every designer layout shares (clothing and bags, local products, photo products):
// the scaled canvas frame, image upload, design saving, cart line editing, clipart
// insertion, the switches above the canvas and the text toolbar state.

import {
  type ChangeEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { cartItemToTracked } from "@/lib/analytics/items";
import { BASE_GUIDE_SEEN_KEY, hasSeen, markSeen } from "@/lib/designer/designerGuide";
import { useGuideStore } from "@/lib/designer/guideStore";
import { trackAddToCart } from "@/lib/analytics/track";
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  type DesignerCanvasRef,
  type SavedDesign,
} from "./DesignerCanvas";
import {
  PreviewToggle,
  SegmentedSwitch,
  type WorkbenchUpload,
} from "./DesignerWorkbench";
import TextToolbar, {
  DEFAULT_TEXT_FONT,
  DEFAULT_TEXT_COLOR,
} from "./TextToolbar";
import { useCartStore, type CartItem } from "@/lib/cart/cartStore";
import { UploadError, prepareUpload } from "@/lib/designer/prepareUpload";
import { UPLOAD_SIZE_ERROR } from "@/lib/designer/uploadRules";

// ── Canvas scaling wrapper ────────────────────────────────────────────────────
// Phones and tablets: shrinks the canvas to the container's width (never above 1:1).
// Desktop (lg+, the full-window workbench): the wrapper fills the stage and the canvas is
// scaled to fit both its width and height, up to MAX_CANVAS_SCALE. Only the on-screen
// size changes: the canvas keeps its 500px coordinates, and DesignerCanvas renders at a
// higher pixel ratio so the enlarged view stays sharp.
// Uses ResizeObserver so it reacts to layout changes without a window resize listener.
const MAX_CANVAS_SCALE = 2;
const FILL_QUERY = "(min-width: 1024px)";

export function ScaledCanvasWrapper({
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
        // The tour's "Vászon" step outlines the canvas as drawn (scaled).
        data-tour="canvas"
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

// Uploads a customer image (picked or dropped) and places it on the canvas: the print file
// and, for a large image, a display copy go straight to storage with signed URLs (see
// lib/designer/uploadRules.ts); the canvas shows the copy and remembers the print file.
const UPLOAD_FAILED = "A feltöltés nem sikerült. Kérjük, próbáld újra.";

async function putToStorage(signedUrl: string, file: Blob): Promise<void> {
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file);
  const res = await fetch(signedUrl, { method: "PUT", headers: { "x-upsert": "false" }, body });
  if (!res.ok) throw new UploadError(res.status === 413 ? UPLOAD_SIZE_ERROR : UPLOAD_FAILED);
}

interface UploadSlot {
  signedUrl: string;
  publicUrl: string;
}

export function useImageUpload(
  canvasRef: RefObject<DesignerCanvasRef | null>
): WorkbenchUpload & { fileInput: ReactNode } {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadFile(file: File): Promise<boolean> {
    setIsUploading(true);
    setError(null);

    try {
      const prepared = await prepareUpload(file);
      const res = await fetch("/api/designs/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          print: { contentType: prepared.print.type, size: prepared.print.size },
          display: prepared.display
            ? { contentType: prepared.display.type, size: prepared.display.size }
            : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        print?: UploadSlot;
        display?: UploadSlot | null;
        error?: string;
      };
      if (!res.ok || !data.print) throw new UploadError(data.error ?? UPLOAD_FAILED);
      const { print, display } = data;

      await Promise.all([
        putToStorage(print.signedUrl, prepared.print),
        display && prepared.display
          ? putToStorage(display.signedUrl, prepared.display)
          : Promise.resolve(),
      ]);
      await canvasRef.current?.addImage(display?.publicUrl ?? print.publicUrl, {
        printSrc: print.publicUrl,
        width: prepared.width,
        height: prepared.height,
      });
      return true;
    } catch (err) {
      console.error("[designer] upload failed:", err);
      setError(err instanceof UploadError ? err.message : UPLOAD_FAILED);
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
export async function saveDesign(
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
export function insertClipart(
  canvasRef: RefObject<DesignerCanvasRef | null>,
  showDark: boolean,
  svgUrl: string,
  darkSvgUrl: string | null
) {
  const displayUrl = showDark && darkSvgUrl ? darkSvgUrl : svgUrl;
  canvasRef.current?.addClipart(displayUrl, svgUrl, darkSvgUrl);
}

// The switches above the canvas: Elöl / Hátul where the product has two printable
// sides, Világos / Sötét termékre once a motif with a dark variant is on the design (with
// an ⓘ that explains it), and the Előnézet toggle.
export function StageSwitches({
  hasSides,
  side,
  onSideChange,
  hasDarkCliparts,
  showDark,
  onDarkChange,
  preview,
  onPreviewChange,
  extra,
}: {
  hasSides: boolean;
  side: "front" | "back";
  onSideChange: (side: "front" | "back") => void;
  hasDarkCliparts: boolean;
  showDark: boolean;
  onDarkChange: (dark: boolean) => void;
  preview: boolean;
  onPreviewChange: (preview: boolean) => void;
  // More switches before the preview toggle (photo products: the puzzle lines).
  extra?: ReactNode;
}) {
  // The explanation opens by itself the first time the switch appears — when a motif with
  // two versions is first put on a design — unless the tour is on screen; then it waits.
  const tourOpen = useGuideStore((s) => s.tourOpen);
  useEffect(() => {
    if (!hasDarkCliparts || tourOpen || hasSeen(BASE_GUIDE_SEEN_KEY)) return;
    markSeen(BASE_GUIDE_SEEN_KEY);
    useGuideStore.getState().openBaseGuide();
  }, [hasDarkCliparts, tourOpen]);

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
          <div className="flex items-center gap-1 sm:gap-1.5">
            <SegmentedSwitch
              label="Minták változata"
              value={showDark ? "dark" : "light"}
              onChange={(v) => onDarkChange(v === "dark")}
              options={[
                {
                  value: "light",
                  label: "Világos termékre",
                  icon: <ColorDot className="border-[1.5px] border-border-medium bg-white" />,
                },
                {
                  value: "dark",
                  label: "Sötét termékre",
                  icon: <ColorDot className="bg-[#24282c]" />,
                },
              ]}
            />
            <button
              type="button"
              onClick={() => useGuideStore.getState().openBaseGuide()}
              aria-label="Mit jelent a Világos / Sötét termékre kapcsoló?"
              title="Mit jelent ez?"
              className="grid h-9 w-9 flex-none place-items-center rounded-full bg-surface sm:h-[42px] sm:w-[42px] text-[#0b7fb6] transition-colors hover:bg-border-light"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M12 10.5v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="12" cy="7.4" r="1.3" fill="currentColor" />
              </svg>
            </button>
          </div>
        )}
        {extra}
        <PreviewToggle on={preview} onChange={onPreviewChange} />
      </div>
    </>
  );
}

// The product-colour dot before the Világos / Sötét termékre labels, like the colour
// swatches of the product card. Phones leave it out: the switch and its ⓘ must fit on one
// line of the canvas card.
function ColorDot({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`box-border hidden h-3 w-3 flex-none rounded-full sm:block ${className}`}
    />
  );
}

export const SAVE_ERROR = "Hiba történt a mentés során. Kérem, próbálja újra.";

const EDIT_LOAD_ERROR =
  "A korábbi terv már nem tölthető be. Tervezd meg újra – mentéskor a kosárban lévő tétel frissül.";

// Editing a cart line (/designer?design=<id>, from the cart): loads the saved design onto
// the canvas once it is ready, and on save puts the result in place of that line.
export function useCartLineEdit(
  canvasRef: RefObject<DesignerCanvasRef | null>,
  editDesignId: string | undefined,
  onShowsDark: (dark: boolean) => void,
  // Puts the loaded design on the canvas; by default straight onto the one on screen. A
  // photo product first switches to the design's orientation (a new canvas), so it
  // loads the design itself and reports nothing here (null).
  loadInto?: (design: SavedDesign) => Promise<{ showsDark: boolean } | null>
) {
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    if (!editDesignId) return;
    try {
      const res = await fetch(`/api/designs/${encodeURIComponent(editDesignId)}`);
      if (!res.ok) throw new Error(`Design load failed: ${res.status}`);
      const { canvasJson } = (await res.json()) as { canvasJson: SavedDesign };
      const loaded = loadInto
        ? await loadInto(canvasJson)
        : await canvasRef.current?.loadDesign(canvasJson);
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
export function productPickerHref(initialClipart: InitialClipart | undefined): string {
  return initialClipart
    ? `/designer?clipart=${encodeURIComponent(initialClipart.id)}`
    : "/designer";
}

// Font/colour of the selected text object, mirrored from the canvas for the toolbar.
export function useActiveText(canvasRef: RefObject<DesignerCanvasRef | null>) {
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
