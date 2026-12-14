// Human-readable shipping description for an order, covering BOTH the new Kvikk fields
// (shippingCourier + deliveryType) and legacy orders (shippingMethod) via a fallback.
// Used by the confirmation email, the order success page, and the admin order detail so
// they all render shipping consistently.

import type {
  DeliveryType,
  ShippingMethod,
} from "@/lib/generated/prisma/client";
import { SHIPPING_LABELS } from "@/lib/shipping/config";
import { formatHuf } from "@/lib/utils/format";
import { STORE_ADDRESS, STORE_ADDRESS_NOTE } from "@/lib/shop/storeInfo";

// Courier slug → display name.
export const COURIER_LABELS: Record<string, string> = {
  mpl: "MPL",
  foxpost: "Foxpost",
  packeta: "Packeta",
  gls: "GLS",
  dpd: "DPD",
  famafutar: "FámaFutár",
};

export interface ShippingDisplay {
  methodLabel: string; // e.g. "GLS átvételi pont", "MPL házhozszállítás", "Személyes átvétel"
  isDeliveryPoint: boolean; // a courier delivery point (Kvikk)
  isPersonalPickup: boolean; // collected at the shop — pointName/pointAddress are the shop's
  pointName?: string;
  pointAddress?: string;
}

// The order fields this helper reads (new Kvikk fields + legacy fallback).
export interface ShippingDisplayInput {
  shippingCourier: string | null;
  deliveryType: DeliveryType | null;
  pickupPointName: string | null;
  pickupPointAddress: string | null;
  shippingMethod: ShippingMethod; // legacy fallback (always present)
}

// Shipping cost for display — a free personal pickup reads "Ingyenes" instead of "0 Ft".
export function formatShippingCost(costHuf: number): string {
  return costHuf > 0 ? formatHuf(costHuf) : "Ingyenes";
}

export function describeShipping(o: ShippingDisplayInput): ShippingDisplay {
  // Personal pickup at the shop — no courier, the location is always the shop itself.
  if (o.deliveryType === "PERSONAL_PICKUP") {
    return {
      methodLabel: "Személyes átvétel",
      isDeliveryPoint: false,
      isPersonalPickup: true,
      pointName: `Varázskép üzlet (${STORE_ADDRESS_NOTE})`,
      pointAddress: STORE_ADDRESS,
    };
  }

  // New Kvikk order.
  if (o.deliveryType) {
    const courier = o.shippingCourier
      ? (COURIER_LABELS[o.shippingCourier] ?? o.shippingCourier)
      : "";
    const isDeliveryPoint = o.deliveryType === "DELIVERY_POINT";
    const typeLabel = isDeliveryPoint ? "átvételi pont" : "házhozszállítás";
    return {
      methodLabel: `${courier} ${typeLabel}`.trim(),
      isDeliveryPoint,
      isPersonalPickup: false,
      pointName: isDeliveryPoint ? (o.pickupPointName ?? undefined) : undefined,
      pointAddress: isDeliveryPoint
        ? (o.pickupPointAddress ?? undefined)
        : undefined,
    };
  }

  // Legacy order (created before the Kvikk migration).
  const isDeliveryPoint = o.shippingMethod === "FOXPOST_LOCKER";
  return {
    methodLabel: SHIPPING_LABELS[o.shippingMethod],
    isDeliveryPoint,
    isPersonalPickup: false,
    pointName: isDeliveryPoint ? (o.pickupPointName ?? undefined) : undefined,
    pointAddress: isDeliveryPoint
      ? (o.pickupPointAddress ?? undefined)
      : undefined,
  };
}
