"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

// The visitor's cookie choice. Necessary cookies need no consent and are not stored here;
// `analytics` gates Google Analytics 4, `marketing` gates the Meta Pixel.
//
// Raise CONSENT_VERSION whenever the categories or the processors listed in the cookie
// notice change: every stored choice is then dropped and the banner asks again.
export const CONSENT_VERSION = 1;

// A choice is asked again after 12 months.
const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export type ConsentCategory = "analytics" | "marketing";

export interface ConsentChoice {
  analytics: boolean;
  marketing: boolean;
}

interface ConsentState extends ConsentChoice {
  // When the visitor last chose (ms since epoch); null = never, or the choice was dropped.
  decidedAt: number | null;
  // The per-category panel ("Beállítások"); not persisted.
  settingsOpen: boolean;
  acceptAll: () => void;
  rejectAll: () => void;
  save: (choice: ConsentChoice) => void;
  openSettings: () => void;
  closeSettings: () => void;
}

const UNDECIDED = { analytics: false, marketing: false, decidedAt: null };

// Whether the stored choice still counts (made, and not older than 12 months).
export function hasValidDecision(
  state: Pick<ConsentState, "decidedAt">,
  now: number = Date.now()
): boolean {
  return state.decidedAt !== null && now - state.decidedAt < CONSENT_MAX_AGE_MS;
}

// Whether a category may run right now. Pure, so components can use it inside a selector
// and get a boolean back: useConsentStore((s) => isGranted(s, "analytics")).
export function isGranted(
  state: Pick<ConsentState, "decidedAt" | ConsentCategory>,
  category: ConsentCategory
): boolean {
  return hasValidDecision(state) && state[category];
}

export const useConsentStore = create<ConsentState>()(
  persist(
    (set) => ({
      ...UNDECIDED,
      settingsOpen: false,

      acceptAll: () =>
        set({
          analytics: true,
          marketing: true,
          decidedAt: Date.now(),
          settingsOpen: false,
        }),

      rejectAll: () =>
        set({
          analytics: false,
          marketing: false,
          decidedAt: Date.now(),
          settingsOpen: false,
        }),

      save: (choice) =>
        set({ ...choice, decidedAt: Date.now(), settingsOpen: false }),

      openSettings: () => set({ settingsOpen: true }),
      closeSettings: () => set({ settingsOpen: false }),
    }),
    {
      name: "varazskep-consent",
      version: CONSENT_VERSION,
      // A choice stored under an older version is dropped: the banner asks again.
      migrate: () => UNDECIDED,
      partialize: (state) => ({
        analytics: state.analytics,
        marketing: state.marketing,
        decidedAt: state.decidedAt,
      }),
    }
  )
);
