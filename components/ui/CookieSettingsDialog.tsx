"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { isGranted, useConsentStore } from "@/lib/consent/consentStore";
import CookieCategoryRow from "@/components/ui/CookieCategoryRow";
import { COOKIE_NOTICE_HREF } from "@/components/ui/CookieBanner";

// "Beállítások": per-category choice. Opens from the banner and from the footer's
// "Sütibeállítások" link; the checkboxes start from the stored choice.
export default function CookieSettingsDialog() {
  // From the valid choice only: after a choice expires the boxes start unticked, never
  // pre-ticked from the old one.
  const storedAnalytics = useConsentStore((s) => isGranted(s, "analytics"));
  const storedMarketing = useConsentStore((s) => isGranted(s, "marketing"));
  const [analytics, setAnalytics] = useState(storedAnalytics);
  const [marketing, setMarketing] = useState(storedMarketing);

  // Escape closes the panel without changing the choice.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") useConsentStore.getState().closeSettings();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Actions are read with getState() at click time, never selected (house Zustand rule).
  const { acceptAll, rejectAll, save, closeSettings } =
    useConsentStore.getState();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center sm:p-6"
      onClick={closeSettings}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-settings-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded bg-white p-6 shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="cookie-settings-title"
          className="text-lg font-semibold text-charcoal"
        >
          Sütibeállítások
        </h2>
        <p className="mt-2 text-sm text-muted">
          Válaszd ki, mely sütiket engedélyezed. A döntésedet bármikor
          módosíthatod az oldal alján a „Sütibeállítások” linkkel. Részletek a{" "}
          <Link
            href={COOKIE_NOTICE_HREF}
            onClick={closeSettings}
            className="text-brand-blue underline-offset-2 hover:underline"
          >
            Süti tájékoztatóban
          </Link>
          .
        </p>

        <div className="mt-4">
          <CookieCategoryRow
            title="Szükséges sütik"
            description="A kosár, a fizetés és a sütibeállítások megjegyzéséhez kellenek; nélkülük a webshop nem működik."
            checked
            disabled
          />
          <CookieCategoryRow
            title="Látogatottsági sütik"
            description="Google Analytics: megmutatja, hogyan használják a látogatók az oldalt (pl. mely termékeket nézik), hogy jobbá tehessük a webshopot."
            checked={analytics}
            onChange={setAnalytics}
          />
          <CookieCategoryRow
            title="Marketing sütik"
            description="Meta Pixel (Facebook, Instagram): méri hirdetéseink eredményét, és lehetővé teszi, hogy releváns hirdetéseket mutassunk."
            checked={marketing}
            onChange={setMarketing}
          />
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => save({ analytics, marketing })}
            className="rounded-sm border border-charcoal px-5 py-2.5 text-sm font-semibold text-charcoal transition-colors hover:bg-off-white"
          >
            Kiválasztottak mentése
          </button>
          <button
            type="button"
            onClick={rejectAll}
            className="rounded-sm bg-charcoal px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-charcoal-dark"
          >
            Csak szükségesek
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="rounded-sm bg-charcoal px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-charcoal-dark"
          >
            Összes elfogadása
          </button>
        </div>
      </div>
    </div>
  );
}
