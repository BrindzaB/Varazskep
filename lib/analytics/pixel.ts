import { META_PIXEL_ID } from "@/lib/analytics/config";
import { deleteCookies } from "@/lib/analytics/cookies";
import type { FbqFunction } from "@/lib/analytics/globals";

// Meta Pixel. Called only after marketing consent (components/analytics/MetaPixel.tsx).
// This is Meta's standard loader stub, typed: calls made before fbevents.js arrives are
// queued and replayed by it.
export function initPixel(): void {
  if (!META_PIXEL_ID || window.fbq) return;

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as FbqFunction;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;

  fbq("consent", "grant");
  fbq("init", META_PIXEL_ID);
  fbq("track", "PageView");
}

// Marketing consent given again after a withdrawal in the same page session.
export function grantPixel(): void {
  window.fbq?.("consent", "grant");
}

// Marketing consent withdrawn in this page session: the Pixel stops sending.
export function revokePixel(): void {
  window.fbq?.("consent", "revoke");
}

// Pixel cookies left on the device without valid consent are removed. No-op when none.
export function deletePixelCookies(): void {
  deleteCookies(["_fbp", "_fbc"]);
}
