import { describe, it, expect, vi, beforeEach } from "vitest";

const design = vi.hoisted(() => ({
  findFirst: vi.fn(),
  updateMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: { design } }));
vi.mock("@/lib/supabase", () => ({
  createSupabaseAdmin: vi.fn(),
  BUCKET_DESIGNS: "designs",
}));

import { getEditableDesignCanvas, updateDesign } from "@/lib/services/design";
import { parseDesignSaveBody } from "@/lib/designer/designRequest";

beforeEach(() => vi.clearAllMocks());

// ── Reopening and overwriting a cart design ───────────────────────────────────

describe("getEditableDesignCanvas", () => {
  it("only looks at unordered, unexpired designs", async () => {
    design.findFirst.mockResolvedValue({ canvasJson: { front: [], back: [] } });
    const json = await getEditableDesignCanvas("d1");
    expect(json).toEqual({ front: [], back: [] });
    const where = design.findFirst.mock.calls[0][0].where;
    expect(where.id).toBe("d1");
    expect(where.orderItem).toEqual({ is: null });
    expect(where.order).toEqual({ is: null });
    expect(where.expiresAt.gt).toBeInstanceOf(Date);
  });

  it("returns null when no such design can be edited", async () => {
    design.findFirst.mockResolvedValue(null);
    expect(await getEditableDesignCanvas("gone")).toBeNull();
  });
});

describe("updateDesign", () => {
  it("overwrites the canvas in one conditional update and clears the old preview", async () => {
    design.updateMany.mockResolvedValue({ count: 1 });
    const canvas = { front: [{ type: "i-text" }], back: [] };
    expect(await updateDesign("d1", canvas)).toBe(true);

    const { where, data } = design.updateMany.mock.calls[0][0];
    expect(where.orderItem).toEqual({ is: null });
    expect(where.order).toEqual({ is: null });
    expect(data.canvasJson).toBe(canvas);
    expect(data.previewUrl).toBeNull();
    // The lifetime restarts: about 45 days from now.
    const days = (data.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(44.9);
    expect(days).toBeLessThanOrEqual(45);
  });

  it("reports false when the design is ordered, expired or missing", async () => {
    design.updateMany.mockResolvedValue({ count: 0 });
    expect(await updateDesign("d1", { front: [], back: [] })).toBe(false);
  });
});

// ── Save request body ─────────────────────────────────────────────────────────

describe("parseDesignSaveBody", () => {
  it("accepts a canvas with a PNG preview", () => {
    const body = { canvasJson: { front: [], back: [] }, previewDataUrl: "data:image/png;base64,AAA" };
    expect(parseDesignSaveBody(body)).toEqual(body);
  });

  it("drops a preview that is not a PNG data URL", () => {
    const parsed = parseDesignSaveBody({
      canvasJson: { front: [], back: [] },
      previewDataUrl: "https://example.com/x.png",
    });
    expect(parsed?.previewDataUrl).toBeNull();
  });

  it("rejects a missing or malformed canvas", () => {
    expect(parseDesignSaveBody(null)).toBeNull();
    expect(parseDesignSaveBody({})).toBeNull();
    expect(parseDesignSaveBody({ canvasJson: [] })).toBeNull();
    expect(parseDesignSaveBody({ canvasJson: "x" })).toBeNull();
  });
});
