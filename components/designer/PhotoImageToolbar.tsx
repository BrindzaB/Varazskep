"use client";

// The toolbar under the canvas while a picture is selected on a photo product (canvas
// print, puzzle): fill the product edge to edge, show the whole picture, or delete it.
// Same capsule look as the TextToolbar, which takes this place when text is selected.

import type { ImageFit } from "./DesignerCanvas";

interface PhotoImageToolbarProps {
  onFit: (mode: ImageFit) => void;
  onDelete: () => void;
}

const FIT_OPTIONS: { mode: ImageFit; label: string; title: string }[] = [
  {
    mode: "cover",
    label: "Kitöltés",
    title: "A kép kitölti a terméket, a kilógó széle levágódik",
  },
  {
    mode: "contain",
    label: "Teljes kép",
    title: "Az egész kép látszik, a szélén üres sáv maradhat",
  },
];

export default function PhotoImageToolbar({ onFit, onDelete }: PhotoImageToolbarProps) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-white p-1.5 shadow-[0_4px_18px_rgb(16_24_40/0.10)]">
      <div className="flex h-9 gap-0.5 rounded-full bg-surface p-[3px]">
        {FIT_OPTIONS.map((option) => (
          <button
            key={option.mode}
            type="button"
            onClick={() => onFit(option.mode)}
            title={option.title}
            className="h-[30px] whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold text-charcoal-dark transition-colors hover:bg-white hover:shadow-[0_1px_2px_rgb(16_24_40/0.14)]"
          >
            {option.label}
          </button>
        ))}
      </div>

      <span className="h-5 w-px flex-none bg-border-light" aria-hidden="true" />

      <button
        type="button"
        onClick={onDelete}
        aria-label="Kép törlése"
        title="Törlés"
        className="grid h-9 w-9 flex-none place-items-center rounded-full bg-surface text-charcoal-dark transition-colors hover:bg-[#fde8e8] hover:text-error"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path d="M9 3h6l1 2h4v2H4V5h4Zm-3 6h12l-1 12H7Z" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}
