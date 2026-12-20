import { describe, it, expect, vi } from "vitest";

// Mock out the DB and Supabase modules so the pure SVG functions can be
// imported without requiring environment variables.
vi.mock("@/lib/db", () => ({
  prisma: { design: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/lib/supabase", () => ({
  createSupabaseAdmin: vi.fn(),
  BUCKET_DESIGNS: "designs",
}));

import { buildSvgFromObjects, buildDesignSvg, printSourceOf } from "@/lib/services/design";

// ── buildSvgFromObjects ───────────────────────────────────────────────────────

describe("buildSvgFromObjects", () => {
  it("returns a valid SVG wrapper for an empty object list", () => {
    const svg = buildSvgFromObjects([], 0, 0, 500, 600);
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="500" height="600"');
    expect(svg).toContain("</svg>");
  });

  it("renders an i-text object as a <text> element", () => {
    const objects = [
      {
        type: "IText",
        text: "Hello",
        left: 250,
        top: 280,
        fontSize: 36,
        fontFamily: "Inter",
        fill: "#000000",
        angle: 0,
        scaleX: 1,
        scaleY: 1,
      },
    ];
    const svg = buildSvgFromObjects(objects, 0, 0, 500, 600);
    expect(svg).toContain("<text");
    expect(svg).toContain("Hello");
    expect(svg).toContain('font-family="Inter"');
    expect(svg).toContain('font-size="36"');
    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain('translate(250, 280)');
  });

  it("renders an image object as an <image> element", () => {
    const objects = [
      {
        type: "Image",
        src: "https://example.com/star.svg",
        left: 250,
        top: 280,
        width: 100,
        height: 100,
        scaleX: 0.8,
        scaleY: 0.8,
        angle: 0,
      },
    ];
    const svg = buildSvgFromObjects(objects, 0, 0, 500, 600);
    expect(svg).toContain("<image");
    expect(svg).toContain('href="https://example.com/star.svg"');
    expect(svg).toContain('translate(250, 280)');
    expect(svg).toContain('scale(0.8, 0.8)');
  });

  it("escapes XML special characters in text content", () => {
    const objects = [
      {
        type: "IText",
        text: 'A & B <test> "quote" \'apos\'',
        left: 250,
        top: 280,
        fontSize: 20,
        fontFamily: "Inter",
        fill: "#000000",
      },
    ];
    const svg = buildSvgFromObjects(objects, 0, 0, 500, 600);
    expect(svg).toContain("A &amp; B &lt;test&gt; &quot;quote&quot; &apos;apos&apos;");
    // Raw characters must not appear inside element content
    expect(svg).not.toContain("A & B");
  });

  it("renders multi-line text with multiple <tspan> elements", () => {
    const objects = [
      {
        type: "IText",
        text: "Line one\nLine two",
        left: 250,
        top: 280,
        fontSize: 24,
        fontFamily: "Inter",
        fill: "#000000",
      },
    ];
    const svg = buildSvgFromObjects(objects, 0, 0, 500, 600);
    const tspanCount = (svg.match(/<tspan/g) ?? []).length;
    expect(tspanCount).toBe(2);
    expect(svg).toContain("Line one");
    expect(svg).toContain("Line two");
  });

  it("includes rotation in the transform when angle is non-zero", () => {
    const objects = [
      {
        type: "IText",
        text: "Rotated",
        left: 250,
        top: 280,
        fontSize: 24,
        fontFamily: "Inter",
        fill: "#000000",
        angle: 45,
        scaleX: 1,
        scaleY: 1,
      },
    ];
    const svg = buildSvgFromObjects(objects, 0, 0, 500, 600);
    expect(svg).toContain("rotate(45)");
  });

  it("skips unknown object types silently", () => {
    const objects = [{ type: "rect", left: 100, top: 100 }];
    const svg = buildSvgFromObjects(objects, 0, 0, 500, 600);
    // Still a valid SVG, with no user elements: only the print area crop frame (in defs).
    expect(svg).toContain("<svg");
    expect(svg.replace(/<defs>[\s\S]*?<\/defs>/, "")).not.toContain("<rect");
    expect(svg).not.toContain("clip-path=");
  });
});

// ── Production export: real size, crop, original images ───────────────────────

const BASE = "https://x.supabase.co/storage/v1/object/public/designs/";
const UUID = "3f2b6c1e-9a7d-4c2e-8b1f-0a9d8c7b6e5f";

describe("production SVG options", () => {
  const photo = {
    type: "Image",
    src: `${BASE}uploads/${UUID}-display.jpg`,
    _printSrc: `${BASE}uploads/${UUID}.jpg`,
    left: 250,
    top: 300,
    width: 2500,
    height: 1875,
    scaleX: 0.3,
    scaleY: 0.3,
  };

  it("states the real size in mm and keeps the px viewBox", () => {
    const svg = buildSvgFromObjects([photo], 55, 38, 390, 524.4, {
      printAreaCm: { width: 35.7, height: 48 },
    });
    expect(svg).toContain('width="357mm" height="480mm"');
    expect(svg).toContain('viewBox="55 38 390 524.4"');
  });

  it("crops the objects at the print area", () => {
    const svg = buildSvgFromObjects([photo], 55, 38, 390, 524.4);
    expect(svg).toContain('<clipPath id="print-area"><rect x="55" y="38" width="390" height="524.4"/>');
    expect(svg).toContain('<g clip-path="url(#print-area)">');
  });

  it("links the original upload instead of the display copy", () => {
    const svg = buildSvgFromObjects([photo], 0, 0, 500, 600, { uploadBase: BASE });
    expect(svg).toContain(`href="${BASE}uploads/${UUID}.jpg"`);
    expect(svg).not.toContain("-display");
  });

  it("ignores a _printSrc that is not one of our uploads", () => {
    expect(printSourceOf({ src: "a.jpg", _printSrc: "https://evil.example/x.jpg" }, BASE)).toBe("a.jpg");
    expect(printSourceOf({ src: "a.jpg", _printSrc: `${BASE}previews/${UUID}.jpg` }, BASE)).toBe("a.jpg");
    expect(printSourceOf({ src: "a.jpg", _printSrc: `${BASE}uploads/${UUID}-display.jpg` }, BASE)).toBe("a.jpg");
    expect(printSourceOf({ src: "a.jpg", _printSrc: `${BASE}uploads/${UUID}.jpg` }, null)).toBe("a.jpg");
  });

  it("scales a two-sided design to mm as a whole", () => {
    const text = { type: "IText", text: "x", left: 250, top: 280 };
    const svg = buildDesignSvg(
      { front: [text], back: [text], printAreaPx: { left: 0, top: 0, width: 300, height: 400 } },
      { printAreaCm: { width: 30, height: 40 } }
    );
    // (300 × 2 + 16 gap) px at 0.1 cm/px; (400 + 28 label) px.
    expect(svg).toContain('width="616mm" height="428mm"');
  });
});

// ── buildDesignSvg ────────────────────────────────────────────────────────────

describe("buildDesignSvg", () => {
  it("returns a single 500×600 SVG when only the front has objects", () => {
    const svg = buildDesignSvg({
      front: [{ type: "IText", text: "Front", left: 250, top: 280, fontSize: 24, fontFamily: "Inter", fill: "#000000" }],
      back: [],
    });
    expect(svg).toContain('width="500" height="600"');
    expect(svg).not.toContain("Hátul");
  });

  it("returns a combined SVG with both panels when back has objects", () => {
    const svg = buildDesignSvg({
      front: [{ type: "IText", text: "Front", left: 250, top: 280, fontSize: 24, fontFamily: "Inter", fill: "#000000" }],
      back: [{ type: "IText", text: "Back", left: 250, top: 280, fontSize: 24, fontFamily: "Inter", fill: "#000000" }],
    });
    expect(svg).toContain("Elől");
    expect(svg).toContain("Hátul");
    expect(svg).toContain("Front");
    expect(svg).toContain("Back");
    // Width should be wider than a single canvas
    const widthMatch = svg.match(/width="(\d+)"/);
    expect(Number(widthMatch?.[1])).toBeGreaterThan(500);
  });

  it("returns a single panel when both sides are empty", () => {
    const svg = buildDesignSvg({ front: [], back: [] });
    expect(svg).toContain('width="500" height="600"');
    expect(svg).not.toContain("Hátul");
  });
});
