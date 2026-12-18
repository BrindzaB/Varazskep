"use client";

import { useEffect } from "react";
import { trackPurchase, type PurchaseData } from "@/lib/analytics/track";
import { isGranted, useConsentStore } from "@/lib/consent/consentStore";

// On the order confirmation page: reports the purchase once per order and tracker
// (trackPurchase keeps the log, so a reload does not count it again). Runs again when a
// consent is granted on this page, e.g. by a first-time visitor answering the banner here.
export default function PurchaseTracker({ purchase }: { purchase: PurchaseData }) {
  const analytics = useConsentStore((s) => isGranted(s, "analytics"));
  const marketing = useConsentStore((s) => isGranted(s, "marketing"));

  useEffect(() => {
    if (analytics || marketing) trackPurchase(purchase);
    // purchase comes from the server render and is stable for the page's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analytics, marketing, purchase.orderId]);

  return null;
}
