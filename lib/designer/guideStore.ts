import { create } from "zustand";
import { BASE_GUIDE_SEEN_KEY, TOUR_SEEN_KEY, markSeen } from "./designerGuide";

// Which designer guide is open: the tour (DesignerTour) or the Világos / Sötét termékre
// window (BaseColorGuideModal). One store, so the two never open over each other: a guide
// waits while the other is on screen. Not persisted: the "seen" flags are in localStorage
// (designerGuide.ts).

interface GuideState {
  tourOpen: boolean;
  baseGuideOpen: boolean;
  openTour: () => void;
  closeTour: () => void;
  openBaseGuide: () => void;
  closeBaseGuide: () => void;
  // Leaving the designer: nothing stays open for the next visit.
  reset: () => void;
}

export const useGuideStore = create<GuideState>()((set) => ({
  tourOpen: false,
  baseGuideOpen: false,
  openTour: () => set({ tourOpen: true, baseGuideOpen: false }),
  closeTour: () => {
    markSeen(TOUR_SEEN_KEY);
    set({ tourOpen: false });
  },
  openBaseGuide: () => set({ baseGuideOpen: true, tourOpen: false }),
  closeBaseGuide: () => {
    markSeen(BASE_GUIDE_SEEN_KEY);
    set({ baseGuideOpen: false });
  },
  reset: () => set({ tourOpen: false, baseGuideOpen: false }),
}));
