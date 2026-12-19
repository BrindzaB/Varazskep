"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const INTERVAL_MS = 3000;
const MAX_TRIES = 10;

// On the "feldolgozás alatt" state of the confirmation page (the Stripe webhook has not
// created the order yet): re-renders the page every 3 s for up to 30 s, so the customer
// sees the confirmed order — and the purchase is reported — without reloading by hand.
export default function OrderPendingRefresh() {
  const router = useRouter();

  useEffect(() => {
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= MAX_TRIES) window.clearInterval(timer);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [router]);

  return null;
}
