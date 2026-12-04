"use client";

export const FONT_OPTIONS = [
  { label: "Sans", family: "Inter, sans-serif" },
  { label: "Serif", family: "Georgia, serif" },
  { label: "Bold", family: "Impact, sans-serif" },
  { label: "Mono", family: "'Courier New', monospace" },
] as const;

export const DEFAULT_TEXT_FONT = FONT_OPTIONS[0].family;
export const DEFAULT_TEXT_COLOR = "#32373c";

const TEXT_COLORS = [
  { name: "Fekete", hex: "#32373c" },
  { name: "Fehér", hex: "#ffffff" },
  { name: "Piros", hex: "#cf2e2e" },
  { name: "Sötétkék", hex: "#1e3a5f" },
  { name: "Szürke", hex: "#9ca3af" },
];

interface TextToolbarProps {
  currentFont: string;
  currentColor: string;
  onFontChange: (font: string) => void;
  onColorChange: (color: string) => void;
  onDelete: () => void;
}

// Options of the selected text: one capsule with the fonts as a segmented control, the
// colours and an icon-only delete, all on one 36px centre line. Below sm it is a two-row
// card instead — the fonts across the top, colours and delete beneath — so it never wraps
// into a ragged pile.
export default function TextToolbar({
  currentFont,
  currentColor,
  onFontChange,
  onColorChange,
  onDelete,
}: TextToolbarProps) {
  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-[22px] bg-white p-1.5 shadow-[0_0_0_1px_rgb(16_24_40/0.05),0_8px_24px_rgb(16_24_40/0.12)] sm:flex sm:w-auto sm:gap-2.5 sm:rounded-full">
      <div className="col-span-2 flex h-9 gap-0.5 rounded-full bg-surface p-[3px]">
        {FONT_OPTIONS.map((font) => {
          const on = currentFont === font.family;
          return (
            <button
              key={font.family}
              type="button"
              onClick={() => onFontChange(font.family)}
              aria-pressed={on}
              title={font.label}
              // Each button previews its own font — a runtime value, so inline style.
              style={{ fontFamily: font.family }}
              className={`h-[30px] flex-1 whitespace-nowrap rounded-full px-1.5 text-[13px] transition-colors sm:flex-none sm:px-3.5 ${
                on
                  ? "bg-white text-charcoal-dark shadow-[0_1px_2px_rgb(16_24_40/0.14)]"
                  : "text-muted hover:text-charcoal-dark"
              }`}
            >
              {font.label}
            </button>
          );
        })}
      </div>

      <span className="hidden h-5 w-px flex-none bg-border-light sm:block" aria-hidden="true" />

      <div className="flex h-9 items-center gap-[7px] px-1.5 sm:px-1">
        {TEXT_COLORS.map(({ name, hex }) => (
          <button
            key={hex}
            type="button"
            onClick={() => onColorChange(hex)}
            aria-label={name}
            aria-pressed={currentColor === hex}
            title={name}
            // Runtime colour value — inline style.
            style={{ backgroundColor: hex }}
            className={`h-[22px] w-[22px] flex-none rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)] outline-offset-2 ${
              currentColor === hex ? "outline outline-2 outline-brand-blue" : ""
            }`}
          />
        ))}
      </div>

      <span className="hidden h-5 w-px flex-none bg-border-light sm:block" aria-hidden="true" />

      <button
        type="button"
        onClick={onDelete}
        aria-label="Szöveg törlése"
        title="Törlés"
        className="grid h-9 w-9 flex-none place-items-center justify-self-end rounded-full bg-surface text-charcoal-dark transition-colors hover:bg-[#fde8e8] hover:text-error"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path d="M9 3h6l1 2h4v2H4V5h4Zm-3 6h12l-1 12H7Z" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}
