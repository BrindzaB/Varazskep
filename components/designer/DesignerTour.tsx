"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { hasValidDecision, useConsentStore } from "@/lib/consent/consentStore";
import {
  TOUR_SEEN_KEY,
  TOUR_STEPS,
  availableSteps,
  clipToViewport,
  hasSeen,
  markSeen,
  placeBubble,
  type Box,
  type BubblePlacement,
  type TourStep,
} from "@/lib/designer/designerGuide";
import { useGuideStore } from "@/lib/designer/guideStore";

// The designer's first-visit tour: a white bubble with an arrow, pointing at one designer
// control after the other (the elements marked data-tour="<id>"), the rest of the page
// dimmed. It opens by itself once, on a visitor's first designer visit (useTourAutoStart),
// and again from the rail's Súgó button. Step texts and placement: lib/designer/designerGuide.ts.

const BUBBLE_WIDTH = 340;
const SPOT_PAD = 6;
// Let the canvas and the page settle before the first bubble appears.
const AUTO_START_DELAY = 800;

function findAnchor(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${id}"]`);
}

// The tour's one automatic start: on a first designer visit, once the cookie banner is
// answered (the two never show at once) and while the Világos / Sötét termékre window is
// not open. Only with a product chosen (?code= or ?slug=): bare /designer shows the
// product chooser over a blurred designer. Not when a cart line is being edited
// (?design=): that visitor has been here. Open/close state: lib/designer/guideStore.ts.
export function useTourAutoStart() {
  const consentDecided = useConsentStore((s) => hasValidDecision(s));
  const baseGuideOpen = useGuideStore((s) => s.baseGuideOpen);

  useEffect(() => {
    if (!consentDecided || baseGuideOpen || hasSeen(TOUR_SEEN_KEY)) return;
    const params = new URLSearchParams(window.location.search);
    if (!(params.has("code") || params.has("slug")) || params.has("design")) return;
    const timer = window.setTimeout(() => {
      // Seen as soon as it opens: a reload mid-tour does not start it over.
      markSeen(TOUR_SEEN_KEY);
      useGuideStore.getState().openTour();
    }, AUTO_START_DELAY);
    return () => window.clearTimeout(timer);
  }, [consentDecided, baseGuideOpen]);
}

export default function DesignerTour({ onClose }: { onClose: () => void }) {
  // The steps are fixed when the tour opens: only those with something on the page.
  const [steps] = useState<TourStep[]>(() =>
    availableSteps(TOUR_STEPS, (id) => findAnchor(id) !== null)
  );
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<Box | null>(null);
  const [placement, setPlacement] = useState<BubblePlacement | null>(null);
  // Moves between steps glide; the first placement does not (it would slide in from 0,0).
  const [glide, setGlide] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const step = steps[index];
  const isLast = index === steps.length - 1;

  // Bring the step's element into view (on phones the product panel is far below).
  useEffect(() => {
    if (!step) return;
    const el = findAnchor(step.id);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
    nextRef.current?.focus({ preventScroll: true });
  }, [step]);

  // Follow the element while the page scrolls or resizes (and during the scroll above).
  useLayoutEffect(() => {
    if (!step) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = findAnchor(step.id);
      const bubble = bubbleRef.current;
      if (!el || !bubble) return;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      const r = el.getBoundingClientRect();
      const target = clipToViewport(
        {
          top: r.top - SPOT_PAD,
          left: r.left - SPOT_PAD,
          width: r.width + SPOT_PAD * 2,
          height: r.height + SPOT_PAD * 2,
        },
        viewport
      );
      setSpot(target);
      setPlacement(
        placeBubble(
          target,
          { width: bubble.offsetWidth, height: bubble.offsetHeight },
          viewport
        )
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    if (bubbleRef.current) ro.observe(bubbleRef.current);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, [step]);

  useEffect(() => {
    if (!placement || glide) return;
    const frame = window.requestAnimationFrame(() => setGlide(true));
    return () => window.cancelAnimationFrame(frame);
  }, [placement, glide]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!step) return null;

  const next = () => (isLast ? onClose() : setIndex(index + 1));

  return (
    <div className="fixed inset-0 z-[60]">
      {/* Catches clicks on the dimmed page: the tour is closed with its own buttons. */}
      <div className="absolute inset-0" />
      {spot && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-[18px] shadow-[0_0_0_3px_#0fa0e4,0_0_0_9999px_rgb(29_33_36/0.55)] ${
            glide ? "motion-safe:transition-all motion-safe:duration-300" : ""
          }`}
          style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
        />
      )}

      <div
        ref={bubbleRef}
        role="dialog"
        aria-labelledby="designer-tour-title"
        aria-describedby="designer-tour-text"
        className={`absolute grid gap-2.5 rounded-[20px] bg-white p-5 shadow-[0_16px_48px_rgb(16_24_40/0.28)] ${
          glide ? "motion-safe:transition-[top,left] motion-safe:duration-300" : ""
        }`}
        style={{
          width: `min(${BUBBLE_WIDTH}px, calc(100vw - 24px))`,
          top: placement?.top ?? 0,
          left: placement?.left ?? 0,
          // Hidden for the one frame before it is measured and placed.
          visibility: placement ? "visible" : "hidden",
        }}
      >
        {placement?.side && <BubbleArrow side={placement.side} offset={placement.arrow} />}

        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wide text-[#0b7fb6]">
            {index + 1} / {steps.length}
          </span>
          <span className="flex gap-[5px]" aria-hidden="true">
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-[18px] bg-brand-blue" : "w-1.5 bg-border-light"
                }`}
              />
            ))}
          </span>
        </div>
        <h2 id="designer-tour-title" className="text-lg font-extrabold text-charcoal-dark">
          {step.title}
        </h2>
        <p id="designer-tour-text" className="text-sm leading-relaxed text-charcoal">
          {step.text}
        </p>

        <div className="mt-1.5 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-1 text-[13px] font-semibold text-muted transition-colors hover:text-charcoal-dark"
          >
            Kihagyom
          </button>
          <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex(index - 1)}
                className="h-11 rounded-full bg-surface px-4 text-[13px] font-semibold text-charcoal-dark transition-colors hover:bg-border-light"
              >
                Vissza
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={next}
              className="h-11 rounded-full bg-brand-blue px-5 text-[13px] font-bold text-white transition-[filter] hover:brightness-95"
            >
              {isLast ? "Kész" : "Tovább"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// A white square turned 45°, half outside the bubble's edge that faces the target.
function BubbleArrow({ side, offset }: { side: NonNullable<BubblePlacement["side"]>; offset: number }) {
  const edge = {
    right: { left: -7, top: offset - 8 },
    left: { right: -7, top: offset - 8 },
    bottom: { top: -7, left: offset - 8 },
    top: { bottom: -7, left: offset - 8 },
  }[side];
  return (
    <span
      aria-hidden="true"
      className="absolute h-4 w-4 rotate-45 rounded-[3px] bg-white"
      style={edge}
    />
  );
}
