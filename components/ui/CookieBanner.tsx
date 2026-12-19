"use client";

import Link from "next/link";
import { useConsentStore } from "@/lib/consent/consentStore";

// The cookie notice's page (on the feature/legal-pages branch, PR #45).
export const COOKIE_NOTICE_HREF = "/cookies";

// Shown at the bottom of the screen until the visitor chooses. "Csak szükségesek" (reject all
// optional cookies) and "Összes elfogadása" are the same size and weight, so refusing is
// exactly as easy as accepting.
export default function CookieBanner() {
  // Actions are read with getState() at click time, never selected (house Zustand rule).
  const { acceptAll, rejectAll, openSettings } = useConsentStore.getState();

  return (
    <div
      role="region"
      aria-label="Sütik"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-light bg-white shadow-card"
    >
      <div className="mx-auto flex max-w-layout flex-col gap-3 px-4 py-3 md:flex-row md:gap-4 md:py-4 md:items-center md:justify-between">
        <div className="text-sm text-charcoal">
          <p className="font-semibold">Sütiket használunk</p>
          <p className="mt-1 text-muted">
            A webshop működéséhez szükséges sütik mindig be vannak kapcsolva.
            Látogatottsági (Google Analytics) és marketing (Meta Pixel) sütiket
            csak a hozzájárulásoddal használunk. Döntésedet bármikor módosíthatod
            az oldal alján a „Sütibeállítások” linkkel.{" "}
            <Link
              href={COOKIE_NOTICE_HREF}
              className="text-brand-blue underline-offset-2 hover:underline"
            >
              Süti tájékoztató
            </Link>
          </p>
        </div>
        {/* Mobile: the two equal choices side by side, settings below them — keeps the
            banner low over the full-screen designer. */}
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-row">
          <button
            type="button"
            onClick={openSettings}
            className="order-last col-span-2 rounded-sm px-4 py-1.5 text-sm font-semibold text-charcoal underline-offset-2 hover:underline sm:order-none sm:py-2.5"
          >
            Beállítások
          </button>
          <button
            type="button"
            onClick={rejectAll}
            className="rounded-sm bg-charcoal px-3 py-2.5 sm:px-6 text-sm font-semibold text-white transition-colors hover:bg-charcoal-dark"
          >
            Csak szükségesek
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="rounded-sm bg-charcoal px-3 py-2.5 sm:px-6 text-sm font-semibold text-white transition-colors hover:bg-charcoal-dark"
          >
            Összes elfogadása
          </button>
        </div>
      </div>
    </div>
  );
}
