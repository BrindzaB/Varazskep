// The designer's first-visit guide: the tour's steps, where its bubble goes, and the
// "already seen" flags kept in localStorage. Pure logic, rendered by
// components/designer/DesignerTour.tsx.

// ── Steps ──────────────────────────────────────────────────────────────────────

// Each step points at the element marked data-tour="<id>" in the designer.
export type TourStepId =
  | "product"
  | "clip"
  | "img"
  | "text"
  | "canvas"
  | "preview"
  | "options"
  | "help";

export interface TourStep {
  id: TourStepId;
  title: string;
  text: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "product",
    title: "Termék",
    text: "Itt válthatsz másik termékre, ha inkább másra vágysz.",
  },
  {
    id: "clip",
    title: "Minta",
    text: "Kész minták közül válogathatsz. Egy kattintás, és rákerül a termékre.",
  },
  {
    id: "img",
    title: "Kép",
    text: "Töltsd fel a saját fotódat vagy logódat. Átlátszó hátterű PNG-vel lesz a legszebb.",
  },
  {
    id: "text",
    title: "Szöveg",
    text: "Feliratot ad a tervhez. Kijelölve átállíthatod a betűtípust és a színt.",
  },
  {
    id: "canvas",
    title: "Vászon",
    text: "Az elemeket húzással mozgathatod, a sarkaiknál nagyíthatod és forgathatod. Csak a jelölt nyomtatási terület kerül a termékre.",
  },
  {
    id: "preview",
    title: "Előnézet",
    text: "Megmutatja, hogy fog kinézni a termék segédvonalak nélkül.",
  },
  {
    id: "options",
    title: "Méret, szín, kosár",
    text: "Válassz méretet és színt, és ha kész, tedd kosárba.",
  },
  {
    id: "help",
    title: "Súgó",
    text: "Ha elakadsz, itt bármikor újranézheted ezt a bemutatót.",
  },
];

// The steps whose element is on the page: a step with nothing to point at is skipped.
export function availableSteps(
  steps: readonly TourStep[],
  isPresent: (id: TourStepId) => boolean
): TourStep[] {
  return steps.filter((step) => isPresent(step.id));
}

// ── Seen flags ─────────────────────────────────────────────────────────────────

// Bump the suffix to show a guide again to everyone after it changes a lot.
export const TOUR_SEEN_KEY = "varazskep-designer-tour-v1";
export const BASE_GUIDE_SEEN_KEY = "varazskep-designer-base-guide-v1";

// When storage cannot be read (blocked, private mode), the guide counts as seen: better
// never to show it than to show it on every visit.
export function hasSeen(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return true;
  }
}

export function markSeen(key: string): void {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Storage unavailable: nothing to remember it in.
  }
}

// ── Bubble placement ───────────────────────────────────────────────────────────

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export type BubbleSide = "right" | "bottom" | "left" | "top";

export interface BubblePlacement {
  top: number;
  left: number;
  // Which side of the target the bubble is on; null when the target is too large to sit
  // beside, and the bubble goes over its lower part with no arrow.
  side: BubbleSide | null;
  // The arrow's centre along the bubble's edge facing the target (px from its top for
  // left/right, from its left for top/bottom).
  arrow: number;
}

const GAP = 16; // between target and bubble
const MARGIN = 12; // between bubble and the window edge
const ARROW_INSET = 24; // the arrow keeps clear of the bubble's rounded corners

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

// Puts the bubble beside the target: right, then below, left, above — the first side
// with room in the window. A target that leaves room on no side (the canvas or the
// product panel on a phone) gets the bubble over its lower part.
export function placeBubble(
  target: Box,
  bubble: { width: number; height: number },
  viewport: { width: number; height: number }
): BubblePlacement {
  const right = target.left + target.width;
  const bottom = target.top + target.height;
  const cx = target.left + target.width / 2;
  const cy = target.top + target.height / 2;

  const alongY = () => {
    const top = clamp(cy - bubble.height / 2, MARGIN, viewport.height - bubble.height - MARGIN);
    return { top, arrow: clamp(cy - top, ARROW_INSET, bubble.height - ARROW_INSET) };
  };
  const alongX = () => {
    const left = clamp(cx - bubble.width / 2, MARGIN, viewport.width - bubble.width - MARGIN);
    return { left, arrow: clamp(cx - left, ARROW_INSET, bubble.width - ARROW_INSET) };
  };

  if (right + GAP + bubble.width + MARGIN <= viewport.width) {
    const { top, arrow } = alongY();
    return { side: "right", left: right + GAP, top, arrow };
  }
  if (bottom + GAP + bubble.height + MARGIN <= viewport.height) {
    const { left, arrow } = alongX();
    return { side: "bottom", top: bottom + GAP, left, arrow };
  }
  if (target.left - GAP - bubble.width >= MARGIN) {
    const { top, arrow } = alongY();
    return { side: "left", left: target.left - GAP - bubble.width, top, arrow };
  }
  if (target.top - GAP - bubble.height >= MARGIN) {
    const { left, arrow } = alongX();
    return { side: "top", top: target.top - GAP - bubble.height, left, arrow };
  }

  const { left } = alongX();
  const top = clamp(
    Math.min(bottom, viewport.height) - bubble.height - GAP,
    MARGIN,
    viewport.height - bubble.height - MARGIN
  );
  return { side: null, top, left, arrow: 0 };
}

// The part of the target inside the window: what the spotlight outlines.
export function clipToViewport(
  target: Box,
  viewport: { width: number; height: number }
): Box {
  const top = Math.max(target.top, 0);
  const left = Math.max(target.left, 0);
  const bottom = Math.min(target.top + target.height, viewport.height);
  const right = Math.min(target.left + target.width, viewport.width);
  return {
    top,
    left,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}
