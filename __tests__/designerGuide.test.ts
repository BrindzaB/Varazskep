import { describe, expect, it } from "vitest";
import {
  TOUR_STEPS,
  availableSteps,
  clipToViewport,
  placeBubble,
} from "@/lib/designer/designerGuide";

const viewport = { width: 1440, height: 860 };
const bubble = { width: 340, height: 200 };

describe("availableSteps", () => {
  it("keeps every step whose element is on the page, in order", () => {
    expect(availableSteps(TOUR_STEPS, () => true).map((s) => s.id)).toEqual([
      "product",
      "clip",
      "img",
      "text",
      "canvas",
      "preview",
      "options",
      "help",
    ]);
  });

  it("skips a step with nothing to point at", () => {
    const ids = availableSteps(TOUR_STEPS, (id) => id !== "preview").map((s) => s.id);
    expect(ids).not.toContain("preview");
    expect(ids).toHaveLength(TOUR_STEPS.length - 1);
  });
});

describe("placeBubble", () => {
  it("puts the bubble right of a rail button, the arrow at the button's middle", () => {
    const target = { top: 160, left: 4, width: 96, height: 80 };
    const p = placeBubble(target, bubble, viewport);
    expect(p.side).toBe("right");
    expect(p.left).toBe(116);
    expect(p.top + p.arrow).toBe(200);
  });

  it("goes below a target near the right edge", () => {
    const target = { top: 90, left: 1000, width: 130, height: 54 };
    const p = placeBubble(target, bubble, viewport);
    expect(p.side).toBe("bottom");
    expect(p.top).toBe(160);
    expect(p.left + p.arrow).toBe(1065);
  });

  it("goes left of a tall panel at the right edge", () => {
    const target = { top: 73, left: 1060, width: 380, height: 787 };
    const p = placeBubble(target, bubble, viewport);
    expect(p.side).toBe("left");
    expect(p.left).toBe(1060 - 16 - 340);
  });

  it("stays inside the window and keeps the arrow off the corners", () => {
    const target = { top: 780, left: 4, width: 96, height: 76 };
    const p = placeBubble(target, bubble, viewport);
    expect(p.side).toBe("right");
    expect(p.top + bubble.height).toBeLessThanOrEqual(viewport.height - 12);
    expect(p.arrow).toBeLessThanOrEqual(bubble.height - 24);
  });

  it("sits over a target that leaves room on no side, without an arrow", () => {
    const phone = { width: 390, height: 844 };
    const target = { top: 150, left: 10, width: 370, height: 600 };
    const p = placeBubble(target, { width: 358, height: 190 }, phone);
    expect(p.side).toBeNull();
    expect(p.top).toBe(750 - 190 - 16);
    expect(p.left).toBe(16);
  });
});

describe("clipToViewport", () => {
  it("cuts a target to the part inside the window", () => {
    expect(
      clipToViewport({ top: -50, left: 10, width: 300, height: 1200 }, { width: 390, height: 844 })
    ).toEqual({ top: 0, left: 10, width: 300, height: 844 });
  });
});
