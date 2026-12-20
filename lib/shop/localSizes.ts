// Display order of a local product's sizes (Variant.size), shared by the product page,
// the designer and the order form.
//
// Photo products (canvas print, puzzle) follow their template's size list, smallest first.
// Everything else uses the clothing order. Sizes neither list knows keep the order the
// admin created them in, after the known ones — before this module an unknown size such as
// "A3" got index -1 and was sorted ahead of everything.

import { getPhotoProduct } from "@/lib/designer/photoTemplates";

const CLOTHING_SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

export function sortLocalSizes(
  sizes: readonly string[],
  mockupType: string | null | undefined
): string[] {
  const photo = getPhotoProduct(mockupType);
  const order = photo ? photo.sizes.map((s) => s.key) : CLOTHING_SIZE_ORDER;
  const rank = (size: string) => {
    const i = order.indexOf(size);
    return i === -1 ? order.length : i;
  };
  // Array.prototype.sort is stable, so unknown sizes keep their original order.
  return [...sizes].sort((a, b) => rank(a) - rank(b));
}
