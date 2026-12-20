import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockSessionCreate } = vi.hoisted(() => ({
  mockSessionCreate: vi.fn(),
}));

vi.mock("stripe", () => ({
  default: class MockStripe {
    checkout = { sessions: { create: mockSessionCreate } };
  },
}));

// Authoritative prices / weights / Kvikk pricing come from the DB and APIs — mocked here.
vi.mock("@/lib/pricing/resolve", () => ({
  getMalfiniPriceMap: vi.fn().mockResolvedValue({}),
  resolveLocalVariantSale: vi.fn(),
  resolvePrintFeeHuf: vi.fn(),
}));
vi.mock("@/lib/services/shipping", () => ({
  resolveParcelWeightGrams: vi.fn().mockResolvedValue(500),
}));
vi.mock("@/lib/kvikk/pricing", () => ({
  getShippingQuote: vi.fn(),
}));
vi.mock("@/lib/services/design", () => ({
  getDesignOrientation: vi.fn(async () => "landscape"),
}));
vi.mock("@/lib/malfini/catalog", () => ({
  filterOrderableSkus: vi.fn().mockResolvedValue(new Set()),
}));

import { POST } from "@/app/api/stripe/checkout/route";
import { getShippingQuote } from "@/lib/kvikk/pricing";
import { resolveLocalVariantSale, resolvePrintFeeHuf } from "@/lib/pricing/resolve";
import { STORE_ORDER_ADDRESS } from "@/lib/shop/storeInfo";

const mockQuote = vi.mocked(getShippingQuote);
const mockSale = vi.mocked(resolveLocalVariantSale);
const mockPrintFee = vi.mocked(resolvePrintFeeHuf);

// A mug: sold online, design optional.
const MUG_SALE = { priceHuf: 3990, sellable: true, requiresDesign: false };

function makeBody(shipping: Record<string, unknown>) {
  return {
    items: [
      {
        source: "local",
        variantId: "variant_abc",
        productName: "Egyedi bögre",
        colorName: "Fehér",
        sizeName: "330ml",
        price: 3990,
        quantity: 1,
        imageUrl: null,
      },
    ],
    customer: {
      name: "Teszt Elek",
      email: "teszt@example.com",
      phone: "+36 30 123 4567",
      shippingAddress: {
        address: "Fő utca 1",
        city: "Budapest",
        postalCode: "1011",
        country: "HU",
      },
    },
    shipping,
    billing: {
      type: "PRIVATE",
      address: { address: "Váci út 10", city: "Budapest", postalCode: "1132" },
    },
    termsAccepted: true,
    gdprConsent: true,
  };
}

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/stripe/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/stripe/checkout — personal pickup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    mockSessionCreate.mockResolvedValue({ url: "https://stripe.test/session" });
    mockSale.mockResolvedValue(MUG_SALE);
  });

  it("creates a session with no shipping line, no courier and the shop's address", async () => {
    const res = await POST(
      makeRequest(makeBody({ deliveryType: "PERSONAL_PICKUP", cost: 0 }))
    );
    expect(res.status).toBe(200);

    // Free and courier-less: Kvikk is never asked for a price.
    expect(mockQuote).not.toHaveBeenCalled();

    const params = mockSessionCreate.mock.calls[0][0];
    expect(params.line_items).toHaveLength(1); // the mug only — no shipping line
    expect(params.metadata.deliveryType).toBe("PERSONAL_PICKUP");
    expect(params.metadata).not.toHaveProperty("shippingCourier");
    expect(params.metadata.shippingCost).toBe("0");
    // The client-sent address is ignored — the shop's own address is stored.
    expect(JSON.parse(params.metadata.shippingAddress)).toEqual(
      STORE_ORDER_ADDRESS
    );
  });

  it("rejects a pickup that claims a shipping cost", async () => {
    const res = await POST(
      makeRequest(makeBody({ deliveryType: "PERSONAL_PICKUP", cost: 990 }))
    );
    expect(res.status).toBe(400);
    expect(mockSessionCreate).not.toHaveBeenCalled();
  });

  it("rejects a pickup without its own billing address", async () => {
    const body = makeBody({ deliveryType: "PERSONAL_PICKUP", cost: 0 });
    body.billing = { type: "PRIVATE", address: null } as never;
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
    expect(mockSessionCreate).not.toHaveBeenCalled();
  });

  it("still requires a courier for home delivery", async () => {
    const res = await POST(
      makeRequest(makeBody({ deliveryType: "HOME_DELIVERY", cost: 1490 }))
    );
    expect(res.status).toBe(400);
    expect(mockSessionCreate).not.toHaveBeenCalled();
  });

  it("still prices home delivery through Kvikk", async () => {
    mockQuote.mockResolvedValue({ grossHuf: 1490 } as never);
    const res = await POST(
      makeRequest(
        makeBody({ deliveryType: "HOME_DELIVERY", courier: "gls", cost: 1490 })
      )
    );
    expect(res.status).toBe(200);
    expect(mockQuote).toHaveBeenCalledOnce();
    const params = mockSessionCreate.mock.calls[0][0];
    expect(params.line_items).toHaveLength(2); // mug + shipping
    expect(params.metadata.shippingCourier).toBe("gls");
  });
});

describe("POST /api/stripe/checkout — photo products (canvas print, puzzle)", () => {
  const PICKUP = { deliveryType: "PERSONAL_PICKUP", cost: 0 };

  function photoBody(extra: Record<string, unknown>) {
    const body = makeBody(PICKUP);
    body.items = [
      {
        ...body.items[0],
        variantId: "variant_canvas_a3",
        productName: "Egyedi vászonkép",
        sizeName: "A3",
        price: 12500,
        ...extra,
      },
    ];
    return body;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    mockSessionCreate.mockResolvedValue({ url: "https://stripe.test/session" });
    mockSale.mockResolvedValue({ priceHuf: 12500, sellable: true, requiresDesign: true });
  });

  it("charges the variant price and no print fee line for a valid design", async () => {
    mockPrintFee.mockResolvedValue(0);
    const res = await POST(makeRequest(photoBody({ designId: "design_1" })));
    expect(res.status).toBe(200);

    const params = mockSessionCreate.mock.calls[0][0];
    expect(params.line_items).toHaveLength(1); // the canvas only
    expect(params.line_items[0].price_data.unit_amount).toBe(12500 * 100);
    expect(mockPrintFee).toHaveBeenCalledWith({
      source: "local",
      variantId: "variant_canvas_a3",
      designId: "design_1",
    });
  });

  it("puts the design's orientation on the ordered line's size", async () => {
    mockPrintFee.mockResolvedValue(0);
    const res = await POST(makeRequest(photoBody({ designId: "design_1" })));
    expect(res.status).toBe(200);
    const params = mockSessionCreate.mock.calls[0][0];
    expect(JSON.parse(params.metadata.item_0).sizeName).toBe("A3 · Fekvő");
  });

  it("ignores the price the client sends", async () => {
    mockPrintFee.mockResolvedValue(0);
    const res = await POST(makeRequest(photoBody({ designId: "design_1", price: 1 })));
    expect(res.status).toBe(200);
    const params = mockSessionCreate.mock.calls[0][0];
    expect(params.line_items[0].price_data.unit_amount).toBe(12500 * 100);
  });

  it("rejects a photo product without a design", async () => {
    const res = await POST(makeRequest(photoBody({})));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("csak saját képpel");
    expect(mockSessionCreate).not.toHaveBeenCalled();
  });

  it("rejects an order-form-only size (canvas A1/A0, puzzle A3+)", async () => {
    mockSale.mockResolvedValue({ priceHuf: 31500, sellable: false, requiresDesign: true });
    const res = await POST(makeRequest(photoBody({ designId: "design_1", sizeName: "A0" })));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("megrendelő lapon");
    expect(mockPrintFee).not.toHaveBeenCalled();
    expect(mockSessionCreate).not.toHaveBeenCalled();
  });

  it("rejects a design that does not fit the size, with a photo-specific message", async () => {
    mockPrintFee.mockResolvedValue(null);
    const res = await POST(makeRequest(photoBody({ designId: "design_1" })));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("nem ehhez a mérethez");
    expect(mockSessionCreate).not.toHaveBeenCalled();
  });

  it("keeps the old message for a mug whose fee cannot be resolved", async () => {
    mockSale.mockResolvedValue(MUG_SALE);
    mockPrintFee.mockResolvedValue(null);
    const body = makeBody(PICKUP);
    const res = await POST(
      makeRequest({ ...body, items: [{ ...body.items[0], designId: "design_mug" }] })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Nem sikerült kiszámolni a nyomtatási díjat.");
  });
});
