"use client";

import { useEffect, useState } from "react";
import { hasValidDecision, useConsentStore } from "@/lib/consent/consentStore";
import CookieBanner from "@/components/ui/CookieBanner";
import CookieSettingsDialog from "@/components/ui/CookieSettingsDialog";

// Mounted once in the shop layout: the banner until the visitor chooses, the settings panel
// when it is opened. Renders nothing on the server and on the first client render — the
// choice lives in localStorage, so the server cannot know it and would otherwise flash the
// banner (and cause a hydration mismatch) for visitors who already chose.
export default function CookieConsent() {
  const [mounted, setMounted] = useState(false);
  const decided = useConsentStore((s) => hasValidDecision(s));
  const settingsOpen = useConsentStore((s) => s.settingsOpen);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;
  if (settingsOpen) return <CookieSettingsDialog />;
  if (!decided) return <CookieBanner />;
  return null;
}
