// Shared look of the product cards on the Termékek page — Malfini garments and local
// products (mugs, pillows) must frame, round and hover identically.

// The Stúdió card lift: no edge line, just one faint, wide shadow — the white card is
// told apart from the grey ground by its colour. Every white card uses it (products page,
// detail page, designer).
export const CARD_SHADOW = "shadow-[0_2px_14px_rgb(16_24_40/0.05)]";

// The product card: a white 24px-rounded surface with the card lift; hover deepens the
// shadow a little and zooms the photo slightly. The popular row's scroller pads for the
// hover shadow's reach.
export const PRODUCT_CARD_CLASS =
  "group flex w-full flex-col overflow-hidden rounded-3xl bg-white shadow-[0_2px_14px_rgb(16_24_40/0.05)] transition-shadow duration-200 hover:shadow-[0_8px_28px_rgb(16_24_40/0.09)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue";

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
