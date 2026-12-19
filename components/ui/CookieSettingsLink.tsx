"use client";

import { useConsentStore } from "@/lib/consent/consentStore";

// Footer link that reopens the cookie settings, so a choice can be changed or withdrawn
// as easily as it was given.
export default function CookieSettingsLink() {
  return (
    <button
      type="button"
      onClick={() => useConsentStore.getState().openSettings()}
      className="text-sm text-muted underline-offset-2 transition-colors hover:text-brand-blue hover:underline"
    >
      Sütibeállítások
    </button>
  );
}
