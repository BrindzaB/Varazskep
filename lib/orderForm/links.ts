// Links into the order form (megrendelő lap) with a product already chosen in its first
// line. The value is the order form catalogue's product key ("local:<id>", "malfini:<code>"),
// the same key the popular list uses.

import { popularKey } from "@/lib/shop/popular";

export const ORDER_FORM_PATH = "/megrendelo-lap";
export const ORDER_FORM_PRODUCT_PARAM = "product";

/** The order form with the given local product preselected. */
export function orderFormProductHref(productId: string): string {
  const key = popularKey({ source: "local", productId });
  return `${ORDER_FORM_PATH}?${ORDER_FORM_PRODUCT_PARAM}=${encodeURIComponent(key)}`;
}
