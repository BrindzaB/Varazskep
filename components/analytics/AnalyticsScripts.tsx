"use client";

import { isGranted, useConsentStore } from "@/lib/consent/consentStore";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import MetaPixel from "@/components/analytics/MetaPixel";

// Mounted once in the shop layout (never in admin). Each tracker gets only its own
// consent category; without consent neither renders a script.
export default function AnalyticsScripts() {
  const analytics = useConsentStore((s) => isGranted(s, "analytics"));
  const marketing = useConsentStore((s) => isGranted(s, "marketing"));

  return (
    <>
      <GoogleAnalytics granted={analytics} />
      <MetaPixel granted={marketing} />
    </>
  );
}
