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
  resolveLocalVariantPrice: vi.fn().mockResolvedValue(3990),
  resolvePrintFeeHuf: vi.fn(),
}));
vi.mock("@/lib/services/shipping", () => ({
  resolveParcelWeightGrams: vi.fn().mockResolvedValue(500),
}));
vi.mock("@/lib/kvikk/pricing", () => ({
  getShippingQuote: vi.fn(),
}));
vi.mock("@/lib/malfini/catalog", () => ({
  filterOrderableSkus: vi.fn().mockResolvedValue(new Set()),
}));

import { POST } from "@/app/api/stripe/checkout/route";
import { getShippingQuote } from "@/lib/kvikk/pricing";
import { STORE_ORDER_ADDRESS } from "@/lib/shop/storeInfo";

const mockQuote = vi.mocked(getShippingQuote);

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
