import type { CartItem } from "@/lib/cart/cartStore";

// One product line as analytics sees it. Every event uses the same item id for a product,
// so GA4 and Meta can join the product page, the cart and the purchase:
//   Malfini → its 3-character product code (e.g. "129")
//   local   → "local-" + the product slug (e.g. "local-bogre")
export interface TrackedItem {
  id: string;
  name: string;
  variant?: string; // "<colour> / <size>"
  category?: string;
  price: number; // gross HUF per piece, print fee included
  quantity: number;
}

export function malfiniItemId(productCode: string): string {
  return productCode;
}

export function localItemId(productSlug: string): string {
  return `local-${productSlug}`;
}

export function variantLabel(colorName: string, sizeName: string): string {
  return [colorName, sizeName].filter(Boolean).join(" / ");
}

export function cartItemToTracked(
  item: Omit<CartItem, "quantity"> & { quantity?: number }
): TrackedItem {
  const id =
    item.source === "malfini"
      ? malfiniItemId(item.productCode ?? item.productSizeCode ?? item.productName)
      : localItemId(item.productSlug ?? item.variantId ?? item.productName);
  return {
    id,
    name: item.productName,
    variant: variantLabel(item.colorName, item.sizeName),
    price: item.price + (item.printFee ?? 0),
    quantity: item.quantity ?? 1,
  };
}

export function itemsValue(items: TrackedItem[]): number {
  return items.reduce((sum, i) => sum + i.price * i.quantity, 0);
}

// A stored order line (confirmation page). `variant` is the local variant with its
// product's slug; Malfini lines carry their product code.
export interface OrderItemForTracking {
  productCode: string | null;
  productName: string;
  colorName: string;
  sizeName: string;
  quantity: number;
  unitPriceHuf: number | null;
  printFeeHuf: number | null;
  variant: { product: { slug: string } } | null;
}

export function orderItemToTracked(item: OrderItemForTracking): TrackedItem {
  return {
    id: item.productCode
      ? malfiniItemId(item.productCode)
      : localItemId(item.variant?.product.slug ?? item.productName),
    name: item.productName,
    variant: variantLabel(item.colorName, item.sizeName),
    price: (item.unitPriceHuf ?? 0) + (item.printFeeHuf ?? 0),
    quantity: item.quantity,
  };
}
