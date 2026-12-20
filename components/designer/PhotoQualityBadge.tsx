// Print quality of the photo on a photo product at the chosen size: a coloured dot, a
// label and one line of advice. Only a warning — a soft photo can still be ordered.

import {
  PHOTO_QUALITY_HINTS,
  PHOTO_QUALITY_LABELS,
  photoQualityOf,
  type PhotoQuality,
} from "@/lib/designer/photoQuality";

const DOT_CLASS: Record<PhotoQuality, string> = {
  good: "bg-[#1fae6b]",
  fair: "bg-[#f2a516]",
  poor: "bg-error",
};

export default function PhotoQualityBadge({ dpi }: { dpi: number }) {
  const quality = photoQualityOf(dpi);
  return (
    <div className="rounded-[18px] bg-surface px-4 py-3 text-[13px]" role="status">
      <p className="flex items-center gap-2 font-semibold text-charcoal-dark">
        <span className={`h-2 w-2 flex-none rounded-full ${DOT_CLASS[quality]}`} aria-hidden="true" />
        {PHOTO_QUALITY_LABELS[quality]}
        <span className="font-normal text-muted">· {Math.round(dpi)} DPI</span>
      </p>
      <p className="mt-1 text-muted">{PHOTO_QUALITY_HINTS[quality]}</p>
    </div>
  );
}
