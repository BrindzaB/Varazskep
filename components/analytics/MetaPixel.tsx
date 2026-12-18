"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { META_PIXEL_ID } from "@/lib/analytics/config";
import {
  deletePixelCookies,
  grantPixel,
  initPixel,
  revokePixel,
} from "@/lib/analytics/pixel";

// Loads fbevents.js only once the visitor has granted marketing consent. Same ordering as
// GoogleAnalytics: the fbq stub (consent grant → init → PageView) is set up first, then
// the script renders.
export default function MetaPixel({ granted }: { granted: boolean }) {
  const [ready, setReady] = useState(false);
  const initialised = useRef(false);
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!META_PIXEL_ID) return;
    if (granted) {
      if (initialised.current) {
        grantPixel();
      } else {
        initPixel(); // sends the first PageView
        initialised.current = true;
        lastPath.current = pathname;
        setReady(true);
      }
    } else {
      if (initialised.current) revokePixel();
      deletePixelCookies();
    }
    // pathname is read only to remember where the first PageView was sent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [granted]);

  // Client-side navigations do not reload the page, so the Pixel would count only the
  // landing page: send a PageView for every later route. (GA4 does this by itself through
  // enhanced measurement's browser-history page views.)
  useEffect(() => {
    if (!granted || !initialised.current || lastPath.current === pathname) return;
    lastPath.current = pathname;
    window.fbq?.("track", "PageView");
  }, [granted, pathname]);

  if (!META_PIXEL_ID || !ready) return null;
  return (
    <Script
      id="meta-pixel"
      src="https://connect.facebook.net/en_US/fbevents.js"
      strategy="afterInteractive"
    />
  );
}
