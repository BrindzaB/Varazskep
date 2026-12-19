"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { GA_MEASUREMENT_ID } from "@/lib/analytics/config";
import {
  deleteGaCookies,
  grantGtag,
  initGtag,
  revokeGtag,
} from "@/lib/analytics/gtag";

// Loads gtag.js only once the visitor has granted analytics consent. The dataLayer is set
// up (consent default → update → config) in an effect first; the <Script> renders only
// after that, so gtag.js always finds the consent default at the head of its queue.
export default function GoogleAnalytics({ granted }: { granted: boolean }) {
  const [ready, setReady] = useState(false);
  const initialised = useRef(false);

  useEffect(() => {
    if (!GA_MEASUREMENT_ID) return;
    if (granted) {
      if (initialised.current) {
        grantGtag();
      } else {
        initGtag();
        initialised.current = true;
        setReady(true);
      }
    } else {
      if (initialised.current) revokeGtag();
      deleteGaCookies();
    }
  }, [granted]);

  if (!GA_MEASUREMENT_ID || !ready) return null;
  return (
    <Script
      id="ga4"
      src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
      strategy="afterInteractive"
    />
  );
}
