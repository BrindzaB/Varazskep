import { GA_MEASUREMENT_ID } from "@/lib/analytics/config";
import { deleteCookies } from "@/lib/analytics/cookies";

// Google Analytics 4 with Consent Mode v2. Called only after analytics consent (see
// components/analytics/GoogleAnalytics.tsx), so gtag.js never loads for a visitor who
// refused or has not chosen yet.
//
// Order matters: the consent default (all denied) goes into the dataLayer first, then the
// update for what the visitor granted, then config. gtag.js replays the queue in order when
// it loads. ad_* stay denied: the shop runs no Google Ads, the marketing category is Meta.

// gtag.js's documented kill switch: while set, it sends nothing at all — not even the
// automatic enhanced-measurement hits (history page views, scrolls) that a consent update
// alone would still let through as cookieless pings.
function setGaDisabled(disabled: boolean): void {
  if (GA_MEASUREMENT_ID) window[`ga-disable-${GA_MEASUREMENT_ID}`] = disabled;
}

export function initGtag(): void {
  if (!GA_MEASUREMENT_ID || window.gtag) return;
  setGaDisabled(false);

  window.dataLayer = window.dataLayer ?? [];
  // gtag.js expects the `arguments` object itself in the dataLayer, not an array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };

  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  window.gtag("consent", "update", { analytics_storage: "granted" });
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID);
}

// Analytics consent given again after a withdrawal in the same page session.
export function grantGtag(): void {
  setGaDisabled(false);
  window.gtag?.("consent", "update", { analytics_storage: "granted" });
}

// Analytics consent withdrawn in this page session: GA stops sending anything. The script
// itself stays until the next page load.
export function revokeGtag(): void {
  setGaDisabled(true);
  window.gtag?.("consent", "update", { analytics_storage: "denied" });
}

// GA cookies left on the device without valid consent (withdrawn now, refused, or an
// expired choice from an earlier visit) are removed. No-op when there are none.
export function deleteGaCookies(): void {
  deleteCookies(["_ga", "_gid", "_gat"]);
}
