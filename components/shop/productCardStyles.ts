// Shared look of the product cards on the Termékek page — Malfini garments and local
// products (mugs, pillows) must frame, round and hover identically.

// The card itself: a white 24px-rounded surface on the grey page, lifted by a hairline
// edge, a tight contact shadow and a wide, soft ambient one; hover deepens both and zooms
// the photo slightly. The popular row's scroller pads for the hover shadow's reach.
export const PRODUCT_CARD_CLASS =
  "group flex w-full flex-col overflow-hidden rounded-3xl bg-white shadow-[0_0_0_1px_rgb(16_24_40/0.04),0_2px_4px_rgb(16_24_40/0.05),0_8px_24px_rgb(16_24_40/0.08)] transition-shadow duration-200 hover:shadow-[0_0_0_1px_rgb(16_24_40/0.05),0_4px_8px_rgb(16_24_40/0.06),0_16px_36px_rgb(16_24_40/0.13)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue";

const PRODUCT_CARD_IMAGE_BASE =
  "h-full w-full transition-transform duration-300 group-hover:scale-[1.04]";

// Malfini garment photos (white background): inset from the frame.
export const PRODUCT_CARD_IMAGE_INSET_CLASS = `${PRODUCT_CARD_IMAGE_BASE} object-contain p-3`;

// Local product photos carry their own (grey) background, which looks wrong as an inset
// square — they fill the image box edge to edge instead.
export const PRODUCT_CARD_IMAGE_FULL_CLASS = `${PRODUCT_CARD_IMAGE_BASE} object-cover`;

// "Népszerű" capsule on the cards of the popular row. Magenta is used for nothing else.
export const PRODUCT_CARD_BADGE_CLASS =
  "absolute left-3 top-3 z-10 rounded-full bg-brand-violet px-2.5 py-0.5 text-xs font-bold text-white";
