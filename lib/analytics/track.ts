import { GA_MEASUREMENT_ID, META_PIXEL_ID } from "@/lib/analytics/config";
import { initGtag } from "@/lib/analytics/gtag";
import { initPixel } from "@/lib/analytics/pixel";
import { itemsValue, type TrackedItem } from "@/lib/analytics/items";
import { isGranted, useConsentStore } from "@/lib/consent/consentStore";

// The one place that sends e-commerce events. Each function fans out to GA4 (analytics
// consent) and the Meta Pixel (marketing consent), each only with its own consent and only
// when its ID is configured. Without consent the event is dropped, never queued.
//
// A page's own mount effects run before the layout's script loader, so a tracker is set up
// here on first use (initGtag / initPixel are idempotent); the loader then adds the script.

const CURRENCY = "HUF";

function gtagIfAllowed(): ((...args: unknown[]) => void) | null {
  if (typeof window === "undefined" || !GA_MEASUREMENT_ID) return null;
  if (!isGranted(useConsentStore.getState(), "analytics")) return null;
  initGtag();
  return window.gtag ?? null;
}

function fbqIfAllowed(): ((...args: unknown[]) => void) | null {
  if (typeof window === "undefined" || !META_PIXEL_ID) return null;
  if (!isGranted(useConsentStore.getState(), "marketing")) return null;
  initPixel();
  return window.fbq ?? null;
}

function gaItems(items: TrackedItem[]) {
  return items.map((i) => ({
    item_id: i.id,
    item_name: i.name,
    ...(i.variant ? { item_variant: i.variant } : {}),
    ...(i.category ? { item_category: i.category } : {}),
    price: i.price,
    quantity: i.quantity,
  }));
}

function pixelContents(items: TrackedItem[]) {
  return {
    content_ids: Array.from(new Set(items.map((i) => i.id))),
    content_type: "product",
    contents: items.map((i) => ({
      id: i.id,
      quantity: i.quantity,
      item_price: i.price,
    })),
  };
}

// Product page opened.
export function trackViewItem(item: TrackedItem): void {
  const value = itemsValue([item]);
  gtagIfAllowed()?.("event", "view_item", {
    currency: CURRENCY,
    value,
    items: gaItems([item]),
  });
  fbqIfAllowed()?.("track", "ViewContent", {
    ...pixelContents([item]),
    content_name: item.name,
    currency: CURRENCY,
    value,
  });
}

// Designer opened for a product (custom event in both).
export function trackDesignerOpen(item: Pick<TrackedItem, "id" | "name">): void {
  gtagIfAllowed()?.("event", "designer_open", {
    item_id: item.id,
    item_name: item.name,
  });
  fbqIfAllowed()?.("trackCustom", "DesignerOpen", {
    content_ids: [item.id],
    content_name: item.name,
  });
}

// A new line (or one more piece) put in the cart, from a product page or the designer.
export function trackAddToCart(item: TrackedItem): void {
  const value = itemsValue([item]);
  gtagIfAllowed()?.("event", "add_to_cart", {
    currency: CURRENCY,
    value,
    items: gaItems([item]),
  });
  fbqIfAllowed()?.("track", "AddToCart", {
    ...pixelContents([item]),
    content_name: item.name,
    currency: CURRENCY,
    value,
  });
}

// Checkout form submitted, just before the Stripe session is requested.
export function trackBeginCheckout(items: TrackedItem[]): void {
  const value = itemsValue(items);
  gtagIfAllowed()?.("event", "begin_checkout", {
    currency: CURRENCY,
    value,
    items: gaItems(items),
  });
  fbqIfAllowed()?.("track", "InitiateCheckout", {
    ...pixelContents(items),
    currency: CURRENCY,
    value,
    num_items: items.reduce((sum, i) => sum + i.quantity, 0),
  });
}

// ── Purchase ──────────────────────────────────────────────────────────────────

export interface PurchaseData {
  orderId: string;
  value: number; // order total in HUF, shipping included
  shipping: number;
  items: TrackedItem[];
}

// Order ids already reported, per tracker, so a reload of the confirmation page (or a
// second visit from the e-mail) never counts the purchase twice. Kept per tracker: a
// visitor who grants marketing consent later still has the purchase reported to Meta.
const SENT_KEY = "varazskep-tracked-purchases";
const SENT_LIMIT = 50;

type SentLog = { ga: string[]; pixel: string[] };

function readSent(): SentLog {
  try {
    const raw = window.localStorage.getItem(SENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<SentLog>) : {};
    return {
      ga: Array.isArray(parsed.ga) ? parsed.ga : [],
      pixel: Array.isArray(parsed.pixel) ? parsed.pixel : [],
    };
  } catch {
    return { ga: [], pixel: [] };
  }
}

function writeSent(log: SentLog): void {
  try {
    window.localStorage.setItem(
      SENT_KEY,
      JSON.stringify({
        ga: log.ga.slice(-SENT_LIMIT),
        pixel: log.pixel.slice(-SENT_LIMIT),
      })
    );
  } catch {
    // Storage full or blocked: the event was sent; at worst a reload repeats it.
  }
}

export function trackPurchase(data: PurchaseData): void {
  if (typeof window === "undefined") return;
  const sent = readSent();
  let changed = false;

  if (!sent.ga.includes(data.orderId)) {
    const gtag = gtagIfAllowed();
    if (gtag) {
      gtag("event", "purchase", {
        transaction_id: data.orderId,
        currency: CURRENCY,
        // GA4's convention: value = items only; shipping is its own parameter.
        value: data.value - data.shipping,
        shipping: data.shipping,
        items: gaItems(data.items),
      });
      sent.ga.push(data.orderId);
      changed = true;
    }
  }

  if (!sent.pixel.includes(data.orderId)) {
    const fbq = fbqIfAllowed();
    if (fbq) {
      // eventID = order id: a later server-side Conversions API event for the same order
      // is deduplicated against this one.
      fbq(
        "track",
        "Purchase",
        {
          ...pixelContents(data.items),
          currency: CURRENCY,
          value: data.value,
          num_items: data.items.reduce((sum, i) => sum + i.quantity, 0),
        },
        { eventID: data.orderId }
      );
      sent.pixel.push(data.orderId);
      changed = true;
    }
  }

  if (changed) writeSent(sent);
}
