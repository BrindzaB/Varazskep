"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  source: "local" | "malfini";
  // Local only:
  variantId?: string;
  productSlug?: string;
  // Malfini only:
  productSizeCode?: string; // 7-char SKU — primary key for checkout
  productCode?: string;     // 3-char code — for navigating back to product detail
  // Shared (always set):
  productName: string;
  colorName: string;
  sizeName: string;
  price: number; // HUF integer
  quantity: number;
  imageUrl: string | null;
  designId?: string; // set when the item was created in the designer
  // The designed product as the customer saw it (mockup + design, PNG in the designs
  // bucket). Shown instead of imageUrl; imageUrl stays the fallback if it is missing
  // or no longer loads (the bucket expires files after 45 days).
  previewUrl?: string;
  printFee?: number; // total print fee in HUF (sum of per-object fees); added on top of price
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">) => void;
  // Puts an edited design in place of the line it was opened from (keyed by its old
  // design id), keeping the line's position and quantity.
  replaceItem: (key: string, item: Omit<CartItem, "quantity">) => void;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: () => number;
  totalPrice: () => number;
}

// A line printed to the customer's design (from the designer). Matters for the withdrawal
// notice: such products carry no 14-day no-reason withdrawal, blank ones do.
export function isCustomItem(item: Pick<CartItem, "designId" | "printFee">): boolean {
  return Boolean(item.designId) || (item.printFee ?? 0) > 0;
}

// Stable identity key for a cart item.
// Designed items (designId set): always unique — each design is a distinct line item.
// Malfini items: keyed by productSizeCode.
// Local items: keyed by variantId.
export function itemKey(
  item: Pick<CartItem, "source" | "variantId" | "productSizeCode" | "designId">
): string {
  if (item.designId) return item.designId;
  if (item.source === "malfini") return item.productSizeCode!;
  return item.variantId!;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (incoming) => {
        set((state) => {
          // Designed items are never merged — each design is a distinct line item
          if (incoming.designId) {
            return { items: [...state.items, { ...incoming, quantity: 1 }] };
          }
          const key = itemKey(incoming);
          const existing = state.items.find((i) => itemKey(i) === key);
          if (existing) {
            return {
              items: state.items.map((i) =>
                itemKey(i) === key ? { ...i, quantity: i.quantity + 1 } : i
              ),
            };
          }
          return { items: [...state.items, { ...incoming, quantity: 1 }] };
        });
      },

      replaceItem: (key, incoming) => {
        set((state) => ({
          items: state.items.map((i) =>
            itemKey(i) === key ? { ...incoming, quantity: i.quantity } : i
          ),
        }));
      },

      removeItem: (key) => {
        set((state) => ({
          items: state.items.filter((i) => itemKey(i) !== key),
        }));
      },

      updateQuantity: (key, quantity) => {
        if (quantity < 1) {
          get().removeItem(key);
          return;
        }
        set((state) => ({
          items: state.items.map((i) =>
            itemKey(i) === key ? { ...i, quantity } : i
          ),
        }));
      },

      clearCart: () => set({ items: [] }),

      totalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),

      totalPrice: () =>
        get().items.reduce((sum, i) => sum + (i.price + (i.printFee ?? 0)) * i.quantity, 0),
    }),
    {
      name: "varazskep-cart",
      version: 3, // bumped — clears stale carts with old CartItem shape on deploy
    }
  )
);
