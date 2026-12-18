import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// lib/analytics/track.ts in a stubbed browser: consent gating, missing IDs, and the
// purchase double-fire guard.

type Call = unknown[];

function fakeWindow() {
  const store = new Map<string, string>();
  const gtagCalls: Call[] = [];
  const fbqCalls: Call[] = [];
  const win = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
    location: { hostname: "localhost" },
    // Pre-set so initGtag / initPixel leave them alone and the calls are recorded here.
    gtag: (...args: unknown[]) => void gtagCalls.push(args),
    fbq: Object.assign((...args: unknown[]) => void fbqCalls.push(args), {
      queue: [],
      loaded: true,
      version: "2.0",
    }),
  };
  return { win, gtagCalls, fbqCalls, store };
}

async function load(env: { ga?: string; pixel?: string }) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", env.ga ?? "");
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", env.pixel ?? "");
  const track = await import("@/lib/analytics/track");
  const { useConsentStore } = await import("@/lib/consent/consentStore");
  const grant = (analytics: boolean, marketing: boolean) =>
    useConsentStore.setState({ analytics, marketing, decidedAt: Date.now() });
  return { track, grant };
}

const PURCHASE = {
  orderId: "order_1",
  value: 5980,
  shipping: 1990,
  items: [{ id: "129", name: "Basic", price: 3990, quantity: 1 }],
};

let fake: ReturnType<typeof fakeWindow>;

beforeEach(() => {
  fake = fakeWindow();
  vi.stubGlobal("window", fake.win);
  vi.stubGlobal("localStorage", fake.win.localStorage);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("consent gating", () => {
  it("sends nothing before any choice", async () => {
    const { track } = await load({ ga: "G-TEST1", pixel: "123" });
    track.trackViewItem(PURCHASE.items[0]);
    expect(fake.gtagCalls).toHaveLength(0);
    expect(fake.fbqCalls).toHaveLength(0);
  });

  it("sends each event only to the tracker whose category is granted", async () => {
    const { track, grant } = await load({ ga: "G-TEST1", pixel: "123" });
    grant(true, false);
    track.trackAddToCart(PURCHASE.items[0]);
    expect(fake.gtagCalls.map((c) => c[1])).toEqual(["add_to_cart"]);
    expect(fake.fbqCalls).toHaveLength(0);
  });

  it("does nothing when the IDs are not configured", async () => {
    const { track, grant } = await load({});
    grant(true, true);
    track.trackBeginCheckout(PURCHASE.items);
    expect(fake.gtagCalls).toHaveLength(0);
    expect(fake.fbqCalls).toHaveLength(0);
  });
});

describe("trackPurchase", () => {
  it("reports an order once per tracker, in HUF, with the order id", async () => {
    const { track, grant } = await load({ ga: "G-TEST1", pixel: "123" });
    grant(true, true);
    track.trackPurchase(PURCHASE);
    track.trackPurchase(PURCHASE); // reload

    expect(fake.gtagCalls).toHaveLength(1);
    expect(fake.gtagCalls[0]).toEqual([
      "event",
      "purchase",
      expect.objectContaining({
        transaction_id: "order_1",
        currency: "HUF",
        value: 3990, // items only; Meta gets the paid total
        shipping: 1990,
      }),
    ]);
    expect(fake.fbqCalls).toHaveLength(1);
    expect(fake.fbqCalls[0]?.[1]).toBe("Purchase");
    expect(fake.fbqCalls[0]?.[3]).toEqual({ eventID: "order_1" });
  });

  it("still reports to Meta when marketing consent comes later", async () => {
    const { track, grant } = await load({ ga: "G-TEST1", pixel: "123" });
    grant(true, false);
    track.trackPurchase(PURCHASE);
    grant(true, true);
    track.trackPurchase(PURCHASE);

    expect(fake.gtagCalls).toHaveLength(1);
    expect(fake.fbqCalls).toHaveLength(1);
  });
});
