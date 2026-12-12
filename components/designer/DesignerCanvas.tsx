"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { Canvas, FabricImage, FabricObject, IText, StaticCanvas } from "fabric";
import { DEFAULT_TEXT_FONT, DEFAULT_TEXT_COLOR } from "./TextToolbar";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  mockupPlacement,
  type ImageSize,
  type PrintArea,
  type PrintSizeCm,
} from "@/lib/designer/templates";
import {
  feeForTier,
  printTierOf,
  scaleToFitA3,
  type PrintFees,
} from "@/lib/pricing/printFee";

// Canvas dimensions live in lib/designer/templates.ts (the server derives print areas from
// them too); re-exported for DesignerLayout's CSS scale factor.
export { CANVAS_HEIGHT, CANVAS_WIDTH };

// The print tiers (10×10 cm / A4 / A3), the A3 cap and the per-object fees live in
// lib/pricing/printFee.ts, shared with the server. The fee computed here is display-only —
// the checkout recomputes it from the stored design geometry, so both sides must use the
// same rule and the same admin-configured fees.

// Fallback natural dimensions used if Fabric can't read the image dimensions
const MOCKUP_NATURAL_WIDTH = 300;
const MOCKUP_NATURAL_HEIGHT = 350;

interface ClipartFabricImage extends FabricImage {
  _clipartLight: string;
  _clipartDark: string | null;
}

// Scales and centers a FabricImage on the canvas (see mockupPlacement). The template's
// print area assumes the mockup has its declared size; a different image would shift the
// print area off the product, so say so loudly during development.
function applyMockupLayout(
  img: FabricImage,
  canvas: StaticCanvas,
  canvasWidth: number,
  canvasHeight: number,
  expectedSize?: ImageSize
): void {
  const naturalWidth = img.width || MOCKUP_NATURAL_WIDTH;
  const naturalHeight = img.height || MOCKUP_NATURAL_HEIGHT;
  if (
    expectedSize &&
    (naturalWidth !== expectedSize.width || naturalHeight !== expectedSize.height)
  ) {
    console.warn(
      `[designer] mockup is ${naturalWidth}×${naturalHeight}, template expects ` +
        `${expectedSize.width}×${expectedSize.height} — the print area will be misplaced`
    );
  }
  const { scale } = mockupPlacement(
    { width: naturalWidth, height: naturalHeight },
    { width: canvasWidth, height: canvasHeight }
  );
  img.set({
    selectable: false,
    evented: false,
    hoverCursor: "default",
    scaleX: scale,
    scaleY: scale,
  });
  canvas.add(img);
  canvas.centerObject(img);
  canvas.sendObjectToBack(img);
}

// Loads a mockup so the canvas stays CORS-clean, which lets us export a PNG preview
// (canvas.toDataURL) for the cart and the order detail. Remote mockups (Malfini CDN, which
// sends no CORS headers) go through our same-origin image proxy with crossOrigin set;
// data-URL/local mockups load directly. On any proxy failure we fall back to a direct load,
// so the designer keeps working (only the preview is skipped: the canvas is tainted).
async function loadMockup(url: string): Promise<FabricImage> {
  const { FabricImage } = await import("fabric");
  if (!/^https?:\/\//i.test(url)) {
    return FabricImage.fromURL(url, { crossOrigin: "anonymous" });
  }
  try {
    return await FabricImage.fromURL(`/api/image-proxy?url=${encodeURIComponent(url)}`, {
      crossOrigin: "anonymous",
    });
  } catch {
    return FabricImage.fromURL(url);
  }
}

// Public API exposed to DesignerLayout via ref
export interface DesignerCanvasRef {
  addClipart: (
    url: string,
    lightUrl: string,
    darkUrl: string | null
  ) => Promise<void>;
  swapClipartVariants: (useDark: boolean) => Promise<void>;
  addImage: (url: string) => Promise<void>;
  addText: () => Promise<void>;
  setTextFont: (font: string) => void;
  setTextColor: (color: string) => void;
  // Removes the selected object — the text toolbar's delete button.
  deleteActive: () => void;
  // Returns serialized user objects (no mockup layer) for both sides
  getCanvasJson: () => { front: object[]; back: object[] };
  // PNG data URL of the product as the customer designed it (mockup + design, no guides),
  // for the cart and the order page. Shows the front when it carries a design, else the
  // back — whichever side is on screen; `mockups` gives each side's mockup image for the
  // side that is not. Null if the canvas is tainted (a cross-origin mockup) or absent.
  getPreviewDataUrl: (mockups: Record<"front" | "back", string>) => Promise<string | null>;
  // Puts a saved design (getCanvasJson's output, read back from the server) on the canvas,
  // both sides: a cart line reopened for editing. Call once the canvas is ready, before the
  // customer has placed anything. Resolves to whether a motif is shown in its dark variant,
  // so the light/dark switch can start in the matching position.
  loadDesign: (json: SavedDesign) => Promise<{ showsDark: boolean }>;
}

// A saved design as getCanvasJson writes it: Fabric objects per side, each with the
// production coordinates (_xCm…) and, on a motif, its light/dark variant URLs.
export interface SavedDesign {
  front?: unknown[];
  back?: unknown[];
}

// Keys getCanvasJson adds to Fabric's own object data; they are not Fabric properties.
const SAVED_EXTRA_KEYS = ["_xCm", "_yCm", "_wCm", "_hCm", "_clipartLight", "_clipartDark"];

interface DesignerCanvasProps {
  // Pre-computed background image URL — can be a data URL (local SVG) or a remote URL (Malfini photo).
  // Computed by the parent (DesignerLayout). When this changes, the background is swapped in place.
  imageUrl: string;
  side?: "front" | "back";
  // Print area in canvas pixels — drives object constraints and the dashed boundary rect.
  // Derived from the product's print template by templateGeometry().
  printArea: PrintArea;
  // Real print area size (cm) — converts the on-canvas pixel design to cm for the saved
  // production coordinates, the print-fee tier and the A3 size cap.
  printAreaCm: PrintSizeCm;
  // Per-object print fees from the admin pricing settings (lib/pricing/settings.ts).
  // Display only — the authoritative charge is recomputed server-side at checkout.
  printFees: PrintFees;
  // Called when text selection changes — isText=true means an IText is selected
  onActiveTextChange?: (isText: boolean, font: string, color: string) => void;
  // Called whenever the total print fee changes (sum of per-object fees across both sides)
  onPrintFeeChange?: (fee: number) => void;
  // Called when the presence of dark-variant-capable cliparts on canvas changes
  onDarkClipartChange?: (hasDark: boolean) => void;
  // Called once the canvas can take objects — the designer places a motif opened from the
  // Minták page here. Called again only if the canvas is rebuilt (its objects are gone then).
  onReady?: () => void;
  // Override canvas height for landscape products (e.g. mugs). Defaults to CANVAS_HEIGHT.
  canvasHeight?: number;
  // The mockup's natural size the print template was measured on (development warning only).
  mockupSize?: ImageSize;
  // Preview mode: the product as it will look — no print area guide, no selection, and the
  // objects cannot be picked up (so a touch anywhere on the canvas scrolls the page).
  preview?: boolean;
}

const DesignerCanvas = forwardRef<DesignerCanvasRef, DesignerCanvasProps>(
  function DesignerCanvas(
    {
      imageUrl,
      side = "front",
      printArea,
      printAreaCm,
      printFees,
      onActiveTextChange,
      onPrintFeeChange,
      onDarkClipartChange,
      onReady,
      canvasHeight,
      mockupSize,
      preview = false,
    },
    ref
  ) {
    const actualCanvasHeight = canvasHeight ?? CANVAS_HEIGHT;
    const canvasElRef = useRef<HTMLCanvasElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    // Read by getPreviewDataUrl, which must leave the guide hidden while previewing.
    const previewRef = useRef(preview);
    const fabricRef = useRef<Canvas | null>(null);
    const shirtImageRef = useRef<FabricImage | null>(null);
    const printAreaRectRef = useRef<FabricObject | null>(null);
    const isInitializedRef = useRef(false);
    const keyDownHandlerRef = useRef<((e: KeyboardEvent) => void) | null>(null);
    const touchStartHandlerRef = useRef<((e: TouchEvent) => void) | null>(null);

    // Tracks which side is currently rendered on the canvas
    const currentSideRef = useRef<"front" | "back">("front");

    // Stores live Fabric objects per side while that side is off-canvas
    const sideObjectsRef = useRef<Record<"front" | "back", FabricObject[]>>({
      front: [],
      back: [],
    });

    // Signals that canvas mechanics are ready — triggers the image loading effect.
    const [isReady, setIsReady] = useState(false);

    // Red center guide line — shown while an object is snapped to horizontal center
    const [showCenterGuide, setShowCenterGuide] = useState(false);

    const onReadyRef = useRef(onReady);
    useEffect(() => {
      onReadyRef.current = onReady;
    }, [onReady]);

    const onActiveTextChangeRef = useRef(onActiveTextChange);
    useEffect(() => {
      onActiveTextChangeRef.current = onActiveTextChange;
    }, [onActiveTextChange]);

    const onPrintFeeChangeRef = useRef(onPrintFeeChange);
    useEffect(() => {
      onPrintFeeChangeRef.current = onPrintFeeChange;
    }, [onPrintFeeChange]);

    const onDarkClipartChangeRef = useRef(onDarkClipartChange);
    useEffect(() => {
      onDarkClipartChangeRef.current = onDarkClipartChange;
    }, [onDarkClipartChange]);

    // Stable refs to the recalc functions — set once the canvas is initialised.
    const recalcPrintFeeRef = useRef<(() => void) | null>(null);
    const recalcDarkClipartRef = useRef<(() => void) | null>(null);

    // Read through a ref: the fee recalc closure is created once at canvas init, so it
    // must not capture the fees by value. Recalculate when the fees change.
    const printFeesRef = useRef(printFees);
    useEffect(() => {
      printFeesRef.current = printFees;
      recalcPrintFeeRef.current?.();
    }, [printFees]);

    // The customer's design objects: everything except the mockup and the dashed print
    // area guide. Not `selectable !== false` — Fabric clears `selectable` on a text object
    // while it is being edited, which would drop that text from the fee and the design.
    const isDesignObject = (o: FabricObject) =>
      o !== shirtImageRef.current && o !== printAreaRectRef.current;

    // Real-world size of an object in cm — the basis of the print tier and the A3 cap.
    const sizeCmOf = (obj: FabricObject) => ({
      wCm: obj.getScaledWidth() * (printAreaCm.width / printArea.width),
      hCm: obj.getScaledHeight() * (printAreaCm.height / printArea.height),
    });

    // Shrinks an object (uniformly, about its centre) so it fits on A3. No-op if it fits.
    const capToA3 = (obj: FabricObject) => {
      const factor = scaleToFitA3(sizeCmOf(obj));
      if (factor >= 1) return;
      const center = obj.getCenterPoint();
      obj.set({
        scaleX: (obj.scaleX ?? 1) * factor,
        scaleY: (obj.scaleY ?? 1) * factor,
      });
      obj.setPositionByOrigin(center, "center", "center");
      obj.setCoords();
    };

    // Brings an object that grew without a drag — a new upload, or text being typed —
    // back within the limits a drag enforces: at most A3, and inside the print area.
    const fitIntoPrintArea = (obj: FabricObject) => {
      capToA3(obj);

      obj.setCoords();
      const br = obj.getBoundingRect();
      const factor = Math.min(
        1,
        printArea.width / br.width,
        printArea.height / br.height
      );
      const center = obj.getCenterPoint();
      if (factor < 1) {
        obj.set({
          scaleX: (obj.scaleX ?? 1) * factor,
          scaleY: (obj.scaleY ?? 1) * factor,
        });
      }

      // Re-centre within the print area if the object now overhangs an edge.
      obj.setPositionByOrigin(center, "center", "center");
      obj.setCoords();
      const fitted = obj.getBoundingRect();
      const halfW = fitted.width / 2;
      const halfH = fitted.height / 2;
      const left = printArea.centerX - printArea.width / 2;
      const top = printArea.centerY - printArea.height / 2;
      const clampedX = Math.min(
        Math.max(center.x, left + halfW),
        left + printArea.width - halfW
      );
      const clampedY = Math.min(
        Math.max(center.y, top + halfH),
        top + printArea.height - halfH
      );
      const dx = clampedX - center.x;
      const dy = clampedY - center.y;
      if (dx !== 0 || dy !== 0) {
        obj.set({ left: obj.left + dx, top: obj.top + dy });
        obj.setCoords();
      }
    };

    // ── Expose canvas API to DesignerLayout ───────────────────────────────────
    useImperativeHandle(ref, () => ({
      async addClipart(url: string, lightUrl: string, darkUrl: string | null) {
        const canvas = fabricRef.current;
        if (!canvas) return;

        const { FabricImage, Control } = await import("fabric");
        const img = await FabricImage.fromURL(url, {
          crossOrigin: "anonymous",
        });

        const CLIPART_INITIAL_SIZE = 80;
        const longestSide = Math.max(img.width ?? 1, img.height ?? 1);
        const scale = CLIPART_INITIAL_SIZE / longestSide;

        img.set({
          scaleX: scale,
          scaleY: scale,
          left: printArea.centerX,
          top: printArea.centerY,
          originX: "center",
          originY: "center",
        });
        // Store both variants so swapClipartVariants can replace the image later
        (img as ClipartFabricImage)._clipartLight = lightUrl;
        (img as ClipartFabricImage)._clipartDark = darkUrl;

        img.controls = buildObjectControls(img.controls, Control);

        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.renderAll();
      },

      async swapClipartVariants(useDark: boolean) {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const { FabricImage, Control } = await import("fabric");

        const replaceObj = async (obj: FabricObject, onCanvas: boolean) => {
          const light = (obj as ClipartFabricImage)._clipartLight as string;
          const dark = (obj as ClipartFabricImage)._clipartDark as
            | string
            | null;
          if (!dark) return obj;
          const targetUrl = useDark ? dark : light;
          const newImg = await FabricImage.fromURL(targetUrl, {
            crossOrigin: "anonymous",
          });
          newImg.set({
            left: obj.left,
            top: obj.top,
            scaleX: obj.scaleX,
            scaleY: obj.scaleY,
            angle: (obj as FabricObject & { angle?: number }).angle ?? 0,
            originX: obj.originX,
            originY: obj.originY,
          });
          (newImg as ClipartFabricImage)._clipartLight = light;
          (newImg as ClipartFabricImage)._clipartDark = dark;
          newImg.controls = buildObjectControls(obj.controls, Control);
          if (onCanvas) {
            canvas.remove(obj);
            canvas.add(newImg);
          }
          return newImg;
        };

        // Swap objects currently on the canvas
        const canvasCliparts = canvas
          .getObjects()
          .filter(
            (o) =>
              o.selectable !== false && (o as ClipartFabricImage)._clipartDark
          );
        for (const obj of [...canvasCliparts]) {
          await replaceObj(obj, true);
        }

        // Swap objects stored off-canvas (other side)
        const otherSide = currentSideRef.current === "front" ? "back" : "front";
        const newOther: FabricObject[] = [];
        for (const obj of sideObjectsRef.current[otherSide]) {
          if ((obj as ClipartFabricImage)._clipartDark) {
            newOther.push(await replaceObj(obj, false));
          } else {
            newOther.push(obj);
          }
        }
        sideObjectsRef.current[otherSide] = newOther;

        canvas.renderAll();
      },

      async addImage(url: string) {
        const canvas = fabricRef.current;
        if (!canvas) return;

        const { FabricImage, Control } = await import("fabric");
        const img = await FabricImage.fromURL(url, {
          crossOrigin: "anonymous",
        });

        const IMAGE_INITIAL_MAX_SIZE = 200;
        const longestSide = Math.max(img.width ?? 1, img.height ?? 1);
        const scale = Math.min(1, IMAGE_INITIAL_MAX_SIZE / longestSide);

        img.set({
          scaleX: scale,
          scaleY: scale,
          left: printArea.centerX,
          top: printArea.centerY,
          originX: "center",
          originY: "center",
        });

        img.controls = buildObjectControls(img.controls, Control);

        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.renderAll();
      },

      async addText() {
        const canvas = fabricRef.current;
        if (!canvas) return;

        const { IText, Control } = await import("fabric");

        const text = new IText("Szöveg", {
          left: printArea.centerX,
          top: printArea.centerY,
          originX: "center",
          originY: "center",
          fontSize: 36,
          fontFamily: DEFAULT_TEXT_FONT,
          fill: DEFAULT_TEXT_COLOR,
          textAlign: "center",
        });

        text.controls = buildObjectControls(text.controls, Control);

        canvas.add(text);
        canvas.setActiveObject(text);
        text.enterEditing();
        text.selectAll();
        canvas.requestRenderAll();
      },

      setTextFont(font: string) {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const active = canvas.getActiveObject() as IText | null;
        if (!active || active.type !== "i-text") return;
        active.set({ fontFamily: font });
        canvas.requestRenderAll();
      },

      setTextColor(color: string) {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const active = canvas.getActiveObject() as IText | null;
        if (!active || active.type !== "i-text") return;
        active.set({ fill: color });
        canvas.requestRenderAll();
      },

      deleteActive() {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const active = canvas.getActiveObject();
        if (!active) return;
        // Same as the Delete key: object:removed recalculates the fee, and clearing the
        // selection hides the text toolbar.
        canvas.remove(active);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
      },

      getCanvasJson() {
        const canvas = fabricRef.current;
        if (!canvas) return { front: [], back: [] };

        const currentSide = currentSideRef.current;
        const otherSide: "front" | "back" =
          currentSide === "front" ? "back" : "front";

        const printLeft = printArea.centerX - printArea.width / 2;
        const printTop = printArea.centerY - printArea.height / 2;

        const withCoords = (obj: FabricObject): object => {
          obj.setCoords();
          const br = obj.getBoundingRect();
          // A motif's light and dark variant URLs are not Fabric properties, so toObject()
          // drops them; they are saved alongside, so a design reopened from the cart can
          // still switch between the variants.
          const clipart = obj as FabricObject & Partial<Pick<ClipartFabricImage, "_clipartLight" | "_clipartDark">>;
          return {
            ...obj.toObject(),
            ...(clipart._clipartLight
              ? {
                  _clipartLight: clipart._clipartLight,
                  _clipartDark: clipart._clipartDark ?? null,
                }
              : {}),
            _xCm: Math.max(
              0,
              (br.left - printLeft) * (printAreaCm.width / printArea.width)
            ),
            _yCm: Math.max(
              0,
              (br.top - printTop) * (printAreaCm.height / printArea.height)
            ),
            _wCm: obj.getScaledWidth() * (printAreaCm.width / printArea.width),
            _hCm:
              obj.getScaledHeight() * (printAreaCm.height / printArea.height),
          };
        };

        const currentObjects = canvas
          .getObjects()
          .filter(isDesignObject)
          .map(withCoords);

        const otherObjects = sideObjectsRef.current[otherSide].map(withCoords);

        return {
          [currentSide]: currentObjects,
          [otherSide]: otherObjects,
          // Print area pixel boundaries — used by the SVG exporter to crop to the
          // printable zone instead of the full canvas.
          printAreaPx: {
            left: printLeft,
            top: printTop,
            width: printArea.width,
            height: printArea.height,
          },
        } as unknown as { front: object[]; back: object[] };
      },

      async getPreviewDataUrl(mockups) {
        const canvas = fabricRef.current;
        if (!canvas) return null;

        const current = currentSideRef.current;
        const objectsOn = (s: "front" | "back") =>
          s === current
            ? canvas.getObjects().filter(isDesignObject)
            : sideObjectsRef.current[s];
        const target: "front" | "back" =
          objectsOn("front").length > 0 || objectsOn("back").length === 0
            ? "front"
            : "back";

        if (target === current) {
          const rect = printAreaRectRef.current;
          try {
            // Clean snapshot: drop any selection handles + hide the dashed guide.
            canvas.discardActiveObject();
            if (rect) rect.set({ visible: false });
            canvas.renderAll();
            return canvas.toDataURL({ format: "png", multiplier: 2 });
          } catch {
            // Tainted canvas (cross-origin mockup without CORS) — no preview.
            return null;
          } finally {
            if (rect) rect.set({ visible: !previewRef.current });
            canvas.renderAll();
          }
        }

        // The side to show is off screen: draw it on a throwaway canvas from its mockup
        // and copies of its objects, laid out exactly as the designer lays it out.
        const { StaticCanvas } = await import("fabric");
        const offscreen = new StaticCanvas(undefined, {
          width: CANVAS_WIDTH,
          height: actualCanvasHeight,
          backgroundColor: "#ffffff",
          enableRetinaScaling: false,
        });
        try {
          const mockup = await loadMockup(mockups[target]);
          applyMockupLayout(mockup, offscreen, CANVAS_WIDTH, actualCanvasHeight);
          for (const obj of sideObjectsRef.current[target]) {
            offscreen.add(await obj.clone());
          }
          offscreen.renderAll();
          return offscreen.toDataURL({ format: "png", multiplier: 2 });
        } catch {
          return null;
        } finally {
          offscreen.dispose();
        }
      },

      async loadDesign(json: SavedDesign) {
        const canvas = fabricRef.current;
        if (!canvas) return { showsDark: false };
        const { util, Control } = await import("fabric");

        // Rebuilds one side's objects as the designer creates them: the trimmed handle set
        // and, on a motif, its light/dark URLs (which Fabric itself does not restore).
        const rebuild = async (saved: unknown[] | undefined) => {
          const items = (Array.isArray(saved) ? saved : []).filter(
            (o): o is Record<string, unknown> => Boolean(o) && typeof o === "object"
          );
          const fabricData = items.map((o) =>
            Object.fromEntries(
              Object.entries(o).filter(([key]) => !SAVED_EXTRA_KEYS.includes(key))
            )
          );
          const objects = await util.enlivenObjects<FabricObject>(fabricData);
          objects.forEach((obj, i) => {
            const light = items[i]._clipartLight;
            const dark = items[i]._clipartDark;
            if (typeof light === "string") {
              (obj as ClipartFabricImage)._clipartLight = light;
              (obj as ClipartFabricImage)._clipartDark = typeof dark === "string" ? dark : null;
            }
            obj.controls = buildObjectControls(obj.controls, Control);
          });
          return objects;
        };

        const [front, back] = await Promise.all([rebuild(json.front), rebuild(json.back)]);
        if (fabricRef.current !== canvas) return { showsDark: false };

        // The side on screen gets its objects on the canvas (object:added fits each into
        // the print area and recalculates the fee); the other side's wait off-canvas, as
        // they do after a side switch.
        const onScreen = currentSideRef.current;
        const offScreen = onScreen === "front" ? "back" : "front";
        const bySide = { front, back };
        bySide[onScreen].forEach((obj) => canvas.add(obj));
        sideObjectsRef.current[offScreen] = bySide[offScreen];
        recalcPrintFeeRef.current?.();
        recalcDarkClipartRef.current?.();
        canvas.requestRenderAll();

        const showsDark = [...front, ...back].some((obj) => {
          const clip = obj as ClipartFabricImage;
          return Boolean(clip._clipartDark) && clip.getSrc() === clip._clipartDark;
        });
        return { showsDark };
      },
    }));

    // ── Init effect: sets up canvas mechanics only — no image loading ─────────
    // Image loading is handled by the effect below, triggered once isReady is true.
    useEffect(() => {
      if (!canvasElRef.current || fabricRef.current) return;

      let isMounted = true;
      const wrapper = wrapperRef.current;

      const init = async () => {
        const { Canvas, IText, Rect, config } = await import("fabric");

        if (!isMounted || !canvasElRef.current) return;

        // On desktop the canvas is shown enlarged (CSS scale, up to 2×, ScaledCanvasWrapper),
        // so it draws at twice the screen's pixel ratio to stay sharp. Display only: the
        // object coordinates, the saved design and the toDataURL exports are unaffected.
        config.configure({ devicePixelRatio: Math.max(window.devicePixelRatio || 1, 1) * 2 });

        const canvas = new Canvas(canvasElRef.current, {
          width: CANVAS_WIDTH,
          height: actualCanvasHeight,
          backgroundColor: "#ffffff",
          preserveObjectStacking: true,
          // Corner handles always keep the aspect ratio; null disables the Shift key
          // that would otherwise switch to free (distorting) scaling.
          uniformScaling: true,
          uniScaleKey: null,
          // A swipe that starts on the mockup scrolls the page (phones), instead of the
          // canvas swallowing it. Turned off per touch below when it lands on an object.
          allowTouchScrolling: true,
        });
        fabricRef.current = canvas;

        // A touch on a design object (or its handles) must move that object, not scroll
        // the page. Fabric decides on its own touchstart whether to block scrolling — and
        // only then follows the finger — so this capture-phase listener on the wrapper
        // runs first and sets the switch for this touch.
        const decideTouchScrolling = (e: TouchEvent) => {
          canvas.allowTouchScrolling = !canvas.findTarget(e).target;
        };
        wrapper?.addEventListener("touchstart", decideTouchScrolling, {
          capture: true,
          passive: true,
        });
        touchStartHandlerRef.current = decideTouchScrolling;

        // Delete selected object on Delete/Backspace
        const handleKeyDown = (e: KeyboardEvent) => {
          const active = canvas.getActiveObject();
          if (active instanceof IText && active.isEditing) return;

          if (e.key === "Delete" || e.key === "Backspace") {
            if (active) {
              canvas.remove(active);
              canvas.discardActiveObject();
              canvas.renderAll();
            }
          }
        };
        window.addEventListener("keydown", handleKeyDown);
        keyDownHandlerRef.current = handleKeyDown;

        // Constrain user-placed objects to stay within the print area
        const printLeft = printArea.centerX - printArea.width / 2;
        const printTop = printArea.centerY - printArea.height / 2;
        const printRight = printArea.centerX + printArea.width / 2;
        const printBottom = printArea.centerY + printArea.height / 2;

        // How close (px) the object center must be to snap to the print area center
        const SNAP_THRESHOLD = 8;

        canvas.on("object:moving", (e) => {
          const obj = e.target;
          if (!obj) return;

          let center = obj.getCenterPoint();
          const halfW = obj.getScaledWidth() / 2;
          const halfH = obj.getScaledHeight() / 2;

          // Snap to horizontal center of the print area
          const nearCenter =
            Math.abs(center.x - printArea.centerX) < SNAP_THRESHOLD;
          if (nearCenter) {
            obj.set({ left: printArea.centerX });
            obj.setCoords();
            center = obj.getCenterPoint();
          }
          setShowCenterGuide(nearCenter);

          const clampedX = Math.min(
            Math.max(center.x, printLeft + halfW),
            printRight - halfW
          );
          const clampedY = Math.min(
            Math.max(center.y, printTop + halfH),
            printBottom - halfH
          );

          const dx = clampedX - center.x;
          const dy = clampedY - center.y;

          if (dx !== 0 || dy !== 0) {
            obj.set({ left: obj.left + dx, top: obj.top + dy });
            obj.setCoords();
          }
        });

        canvas.on("object:modified", () => setShowCenterGuide(false));

        // Recalculates total print fee across all objects on both sides and fires callback.
        const recalcPrintFee = () => {
          const c = fabricRef.current;
          if (!c) return;
          const currentObjs = c
            .getObjects()
            .filter(isDesignObject);
          const otherSide =
            currentSideRef.current === "front" ? "back" : "front";
          const otherObjs = sideObjectsRef.current[otherSide];
          const total = [...currentObjs, ...otherObjs].reduce((sum, obj) => {
            // Objects are capped at A3, so null (over A3) cannot occur; price it as A3
            // rather than drop it if it ever does.
            const tier = printTierOf(sizeCmOf(obj)) ?? "a3";
            return sum + feeForTier(tier, printFeesRef.current);
          }, 0);
          onPrintFeeChangeRef.current?.(total);
        };
        recalcPrintFeeRef.current = recalcPrintFee;

        const recalcDarkClipart = () => {
          const c = fabricRef.current;
          if (!c) return;
          const currentHas = c
            .getObjects()
            .some(
              (o) =>
                o.selectable !== false && (o as ClipartFabricImage)._clipartDark
            );
          const otherSide =
            currentSideRef.current === "front" ? "back" : "front";
          const otherHas = sideObjectsRef.current[otherSide].some(
            (o) => (o as ClipartFabricImage)._clipartDark
          );
          onDarkClipartChangeRef.current?.(currentHas || otherHas);
        };
        recalcDarkClipartRef.current = recalcDarkClipart;

        const lastGoodState = new WeakMap<
          FabricObject,
          {
            scaleX: number;
            scaleY: number;
            left: number;
            top: number;
          }
        >();

        canvas.on("object:added", (e) => {
          const obj = e.target;
          if (!obj || obj.selectable === false) return;
          // A large uploaded image can start out bigger than A3 or the print area.
          fitIntoPrintArea(obj);
          lastGoodState.set(obj, {
            scaleX: obj.scaleX ?? 1,
            scaleY: obj.scaleY ?? 1,
            left: obj.left ?? 0,
            top: obj.top ?? 0,
          });
          recalcPrintFee();
          recalcDarkClipart();
        });

        canvas.on("object:removed", (e) => {
          if (e.target && e.target.selectable !== false) {
            recalcPrintFee();
            recalcDarkClipart();
          }
        });

        canvas.on("object:modified", (e) => {
          if (e.target && e.target.selectable !== false) recalcPrintFee();
        });

        canvas.on("object:scaling", (e) => {
          const obj = e.target;
          if (!obj) return;

          // Nothing may be printed larger than A3: stop growing at that size.
          capToA3(obj);
          obj.setCoords();
          const br = obj.getBoundingRect();

          if (
            br.left < printLeft ||
            br.top < printTop ||
            br.left + br.width > printRight ||
            br.top + br.height > printBottom
          ) {
            const good = lastGoodState.get(obj);
            if (good) {
              obj.set({
                scaleX: good.scaleX,
                scaleY: good.scaleY,
                left: good.left,
                top: good.top,
              });
              obj.setCoords();
            }
          } else {
            lastGoodState.set(obj, {
              scaleX: obj.scaleX ?? 1,
              scaleY: obj.scaleY ?? 1,
              left: obj.left ?? 0,
              top: obj.top ?? 0,
            });
          }
        });

        const notifyTextSelection = (selected: FabricObject | undefined) => {
          if (selected instanceof IText) {
            const font =
              typeof selected.fontFamily === "string"
                ? selected.fontFamily
                : DEFAULT_TEXT_FONT;
            const color =
              typeof selected.fill === "string"
                ? selected.fill
                : DEFAULT_TEXT_COLOR;
            onActiveTextChangeRef.current?.(true, font, color);
          } else {
            onActiveTextChangeRef.current?.(false, "", "");
          }
        };

        canvas.on("selection:created", (e) => {
          notifyTextSelection(e.selected?.[0]);
        });
        canvas.on("selection:updated", (e) => {
          notifyTextSelection(e.selected?.[0]);
        });
        canvas.on("selection:cleared", () => {
          onActiveTextChangeRef.current?.(false, "", "");
          setShowCenterGuide(false);
        });

        // Typing makes a text object wider without any scaling — keep it within A3 and
        // the print area too, shrinking the text as the line grows.
        canvas.on("text:changed", (e) => {
          const obj = e.target;
          if (!obj) return;
          fitIntoPrintArea(obj);
          recalcPrintFee();
          canvas.requestRenderAll();
        });

        // Dashed print area boundary — visual guide, not interactive
        const printAreaRect = new Rect({
          left: printArea.centerX,
          top: printArea.centerY,
          width: printArea.width,
          height: printArea.height,
          fill: "transparent",
          stroke: "#abb8c3",
          strokeWidth: 1.5,
          strokeDashArray: [6, 4],
          selectable: false,
          evented: false,
          hoverCursor: "default",
          originX: "center",
          originY: "center",
        });
        canvas.add(printAreaRect);
        printAreaRectRef.current = printAreaRect;
        canvas.renderAll();

        currentSideRef.current = "front";
        isInitializedRef.current = true;
        if (isMounted) {
          setIsReady(true);
          onReadyRef.current?.();
        }
      };

      init().catch(console.error);

      return () => {
        isMounted = false;
        if (keyDownHandlerRef.current) {
          window.removeEventListener("keydown", keyDownHandlerRef.current);
          keyDownHandlerRef.current = null;
        }
        if (touchStartHandlerRef.current) {
          wrapper?.removeEventListener("touchstart", touchStartHandlerRef.current, {
            capture: true,
          });
          touchStartHandlerRef.current = null;
        }
        fabricRef.current?.dispose();
        fabricRef.current = null;
        isInitializedRef.current = false;
      };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Background image + side switch effect ────────────────────────────────
    // Runs when the canvas is ready, when imageUrl changes (color or Malfini variant),
    // or when side changes. A single effect handles both cases:
    //   - side changed: save current objects, restore incoming side's objects, load new image
    //   - only imageUrl changed: swap background in place, objects stay
    useEffect(() => {
      if (!isReady || !imageUrl) return;
      const canvas = fabricRef.current;
      if (!canvas) return;

      const previousSide = currentSideRef.current;
      const sideChanged = previousSide !== side;

      let cancelled = false;

      const update = async () => {
        if (sideChanged) {
          // Stash current side's user objects off-canvas
          const userObjects = canvas
            .getObjects()
            .filter(isDesignObject);
          sideObjectsRef.current[previousSide] = userObjects;
          userObjects.forEach((o) => canvas.remove(o));
        }

        const newImg = await loadMockup(imageUrl);
        if (cancelled) return;

        if (shirtImageRef.current) canvas.remove(shirtImageRef.current);
        applyMockupLayout(
          newImg,
          canvas,
          CANVAS_WIDTH,
          actualCanvasHeight,
          mockupSize
        );
        shirtImageRef.current = newImg;

        if (sideChanged) {
          // Restore the incoming side's objects
          sideObjectsRef.current[side].forEach((o) => canvas.add(o));
          currentSideRef.current = side;
          // Update print fee after side switch (objects changed)
          recalcPrintFeeRef.current?.();
        }

        canvas.renderAll();
      };

      update().catch(console.error);
      return () => {
        cancelled = true;
      };
    }, [isReady, imageUrl, side]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Preview mode ──────────────────────────────────────────────────────────
    // Hides the print area guide and the selection, and stops objects from being picked
    // up. Nothing about the design changes; switching back restores the editing view.
    useEffect(() => {
      previewRef.current = preview;
      const canvas = fabricRef.current;
      if (!isReady || !canvas) return;
      if (preview) {
        canvas.discardActiveObject();
        setShowCenterGuide(false);
      }
      canvas.selection = !preview;
      canvas.skipTargetFind = preview;
      printAreaRectRef.current?.set({ visible: !preview });
      canvas.requestRenderAll();
    }, [isReady, preview]);

    const printTop = printArea.centerY - printArea.height / 2;

    return (
      <div ref={wrapperRef} className="relative bg-white">
        <canvas ref={canvasElRef} />
        {showCenterGuide && (
          <div
            className="pointer-events-none absolute"
            style={{
              left: printArea.centerX - 0.5,
              top: printTop,
              width: 1,
              height: printArea.height,
              backgroundColor: "#ef4444",
            }}
          />
        )}
      </div>
    );
  }
);

export default DesignerCanvas;

// ── Helpers ───────────────────────────────────────────────────────────────────

// Controls for a user-placed object: the default set without the four side handles
// (ml/mr/mt/mb), which stretch one dimension only and would distort the artwork, plus a
// delete button. The corner handles scale proportionally (see uniformScaling on the canvas).
function buildObjectControls(
  controls: FabricObject["controls"],
  Control: typeof import("fabric").Control
): FabricObject["controls"] {
  const kept = Object.fromEntries(
    Object.entries(controls).filter(([key]) => !SIDE_HANDLES.has(key))
  );
  return { ...kept, deleteControl: buildDeleteControl(Control) };
}

const SIDE_HANDLES = new Set(["ml", "mr", "mt", "mb"]);

// Builds a delete control (charcoal circle with white ×) for any Fabric object.
function buildDeleteControl(Control: typeof import("fabric").Control) {
  return new Control({
    x: 0.5,
    y: -0.5,
    cursorStyle: "pointer",
    sizeX: 24,
    sizeY: 24,
    mouseUpHandler: (_eventData, transform) => {
      const target = transform.target;
      const c = target.canvas;
      if (c) {
        c.remove(target);
        c.requestRenderAll();
      }
      return true;
    },
    render: (ctx, left, top) => {
      const radius = 11;
      const arm = 4;
      ctx.save();
      ctx.translate(left, top);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.fillStyle = "#32373c";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-arm, -arm);
      ctx.lineTo(arm, arm);
      ctx.moveTo(arm, -arm);
      ctx.lineTo(-arm, arm);
      ctx.stroke();
      ctx.restore();
    },
  });
}
