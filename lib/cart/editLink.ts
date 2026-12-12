import type { CartItem } from "./cartStore";

// The designer URL that reopens a designed cart line for editing: the same product,
// colour and size, with the saved design loaded onto the canvas. Null for a line with no
// design (a plain product), or one missing what the designer needs to find the product.
export function designerEditHref(
  item: Pick<
    CartItem,
    "source" | "designId" | "productCode" | "productSizeCode" | "productSlug" | "colorName" | "sizeName"
  >
): string | null {
  if (!item.designId) return null;
  const params = new URLSearchParams();
  if (item.source === "malfini") {
    if (!item.productCode || !item.productSizeCode) return null;
    params.set("code", item.productCode);
    params.set("sku", item.productSizeCode);
  } else {
    if (!item.productSlug) return null;
    params.set("slug", item.productSlug);
    params.set("color", item.colorName);
    params.set("size", item.sizeName);
  }
  params.set("design", item.designId);
  return `/designer?${params.toString()}`;
}
