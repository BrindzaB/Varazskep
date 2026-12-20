import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import {
  getMalfiniPriceMap,
  resolveLocalVariantSale,
  resolvePrintFeeHuf,
} from "@/lib/pricing/resolve";
import type { CartItem } from "@/lib/cart/cartStore";
import { resolveParcelWeightGrams } from "@/lib/services/shipping";
import { getShippingQuote } from "@/lib/kvikk/pricing";
import { normalizeHungarianPhone } from "@/lib/utils/phone";
import { COURIER_LABELS } from "@/lib/shipping/display";
import type { KvikkCourier } from "@/lib/kvikk/types";
import {
  encodeCartItems,
  MAX_CART_LINES,
  STRIPE_METADATA_VALUE_MAX,
  type CartItemMeta,
} from "@/lib/checkout/cartMetadata";
import { resolveBilling } from "@/lib/checkout/billing";
import { filterOrderableSkus } from "@/lib/malfini/catalog";
import { STORE_ORDER_ADDRESS } from "@/lib/shop/storeInfo";
import { getDesignOrientation } from "@/lib/services/design";
import { ORIENTATION_LABELS } from "@/lib/designer/photoTemplates";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
});

interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
  shippingAddress: {
    address: string;
    city: string;
    postalCode: string;
    country: string;
  };
}

interface ShippingInfo {
  deliveryType: "HOME_DELIVERY" | "DELIVERY_POINT" | "PERSONAL_PICKUP";
  courier?: KvikkCourier; // Kvikk orders only — absent for PERSONAL_PICKUP
  cost: number; // gross HUF (incl. VAT), customer-facing — always 0 for PERSONAL_PICKUP
  // Delivery-point orders only:
  deliveryPointType?: string;
  deliveryPointId?: string;
  pointName?: string;
  pointAddress?: string;
}

interface CheckoutRequestBody {
  items: CartItem[];
  customer: CustomerInfo;
  shipping: ShippingInfo;
  billing: unknown; // BillingRequest — validated by resolveBilling
  termsAccepted: boolean;
  gdprConsent: boolean;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = body as Partial<CheckoutRequestBody>;

  if (
    !parsed.items ||
    !Array.isArray(parsed.items) ||
    parsed.items.length === 0
  ) {
    return NextResponse.json({ error: "A kosár üres." }, { status: 400 });
  }

  if (parsed.items.length > MAX_CART_LINES) {
    return NextResponse.json(
      { error: `Egy rendelésben legfeljebb ${MAX_CART_LINES} tétel lehet.` },
      { status: 400 }
    );
  }

  // The quantity becomes both the Stripe line quantity and the stored OrderItem
  // quantity, so it must be a real piece count.
  if (
    !parsed.items.every((i) => Number.isInteger(i.quantity) && i.quantity > 0)
  ) {
    return NextResponse.json(
      { error: "Érvénytelen darabszám." },
      { status: 400 }
    );
  }

  if (!parsed.customer || !parsed.gdprConsent || !parsed.shipping) {
    return NextResponse.json({ error: "Hiányzó adatok." }, { status: 400 });
  }

  if (parsed.termsAccepted !== true) {
    return NextResponse.json(
      { error: "Az Általános Szerződési Feltételek elfogadása kötelező." },
      { status: 400 }
    );
  }

  const { items, customer, shipping, billing, gdprConsent } =
    parsed as CheckoutRequestBody;

  // Normalize + validate the recipient phone here (authoritative). Kvikk rejects a
  // malformed number only at shipment-creation time — long after payment — so an
  // unshippable number must never reach a paid order. Store the canonical +36 form.
  const normalizedPhone = normalizeHungarianPhone(customer.phone ?? "");
  if (!normalizedPhone) {
    return NextResponse.json(
      { error: "Érvénytelen telefonszám." },
      { status: 400 }
    );
  }

  // Basic shipping-shape validation. The cost is validated against live Kvikk pricing
  // after the parcel weight is known (see below the item loop).
  if (
    shipping.deliveryType !== "HOME_DELIVERY" &&
    shipping.deliveryType !== "DELIVERY_POINT" &&
    shipping.deliveryType !== "PERSONAL_PICKUP"
  ) {
    return NextResponse.json(
      { error: "Érvénytelen szállítási mód." },
      { status: 400 }
    );
  }
  // Personal pickup is free and needs no courier; every other mode goes through Kvikk.
  const isPickup = shipping.deliveryType === "PERSONAL_PICKUP";
  if (isPickup ? shipping.cost !== 0 : !shipping.courier) {
    return NextResponse.json(
      { error: "Érvénytelen szállítási mód." },
      { status: 400 }
    );
  }
  if (
    shipping.deliveryType === "DELIVERY_POINT" &&
    (!shipping.deliveryPointType || !shipping.deliveryPointId)
  ) {
    return NextResponse.json(
      { error: "Hiányzó átvételi pont." },
      { status: 400 }
    );
  }
  // Billing data — required on every webshop order, since the shop invoices each one.
  // "Same as shipping" resolves against the home-delivery address only; a delivery
  // point's or the shop's address is never the customer's.
  const billingInfo = resolveBilling(billing, customer.name ?? "", {
    homeDelivery: shipping.deliveryType === "HOME_DELIVERY",
    address: customer.shippingAddress ?? { address: "", city: "", postalCode: "" },
  });
  if (!billingInfo) {
    return NextResponse.json(
      { error: "Hiányzó vagy érvénytelen számlázási adatok." },
      { status: 400 }
    );
  }
  const billingMetadata = JSON.stringify(billingInfo);
  if (billingMetadata.length > STRIPE_METADATA_VALUE_MAX) {
    return NextResponse.json(
      { error: "Túl hosszú számlázási adatok." },
      { status: 400 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
  let totalWeightGrams = 0;

  // Resolve Malfini prices in one batch before iterating items. These are the
  // authoritative prices — the client-supplied cart price is never trusted.
  const malfiniSkus = items
    .filter((i) => i.source === "malfini")
    .map((i) => i.productSizeCode)
    .filter((c): c is string => !!c);

  const [malfiniPriceMap, orderableSkus] = await Promise.all([
    getMalfiniPriceMap(malfiniSkus),
    filterOrderableSkus(malfiniSkus),
  ]);

  // Build Stripe line items with authoritative prices and the metadata payload.
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const cartItemsMeta: CartItemMeta[] = [];

  for (const item of items) {
    let unitPriceHuf: number;
    // Photo product (canvas print, puzzle): printing included, design checked instead.
    let isPhotoProduct = false;

    if (item.source === "local") {
      if (!item.variantId) {
        return NextResponse.json(
          { error: "Hiányzó variáns azonosító." },
          { status: 400 }
        );
      }
      // Look up the variant price from the DB — do not trust the client-provided price.
      const sale = await resolveLocalVariantSale(item.variantId);
      if (sale === null) {
        return NextResponse.json(
          { error: "A termék változat nem található." },
          { status: 400 }
        );
      }
      // Order-form-only products, and photo product sizes sold only through the order
      // form (canvas A1/A0, puzzle A3+).
      if (!sale.sellable) {
        return NextResponse.json(
          { error: `A(z) ${item.productName} ebben a változatban csak a megrendelő lapon rendelhető. Kérjük, távolítsd el a kosárból.` },
          { status: 400 }
        );
      }
      // A canvas print or puzzle is sold with the customer's picture on it.
      if (sale.requiresDesign && !item.designId) {
        return NextResponse.json(
          { error: `A(z) ${item.productName} csak saját képpel rendelhető. Kérjük, tervezd meg a tervezőben.` },
          { status: 400 }
        );
      }
      unitPriceHuf = sale.priceHuf;
      isPhotoProduct = sale.requiresDesign;
      totalWeightGrams +=
        (await resolveParcelWeightGrams({
          source: "local",
          variantId: item.variantId,
        })) * item.quantity;
    } else {
      // source === "malfini"
      if (!item.productSizeCode) {
        return NextResponse.json(
          { error: "Hiányzó termék méretkód." },
          { status: 400 }
        );
      }
      // A product the admin switched off may still sit in an older cart.
      if (!orderableSkus.has(item.productSizeCode)) {
        return NextResponse.json(
          { error: "A kosárban van egy már nem rendelhető termék. Kérjük, távolítsd el." },
          { status: 400 }
        );
      }
      unitPriceHuf = malfiniPriceMap[item.productSizeCode] ?? 0;
      if (unitPriceHuf === 0) {
        return NextResponse.json(
          { error: "Nem sikerült lekérni a termék árát." },
          { status: 400 }
        );
      }
      totalWeightGrams +=
        (await resolveParcelWeightGrams({
          source: "malfini",
          productCode: item.productCode ?? "",
          productSizeCode: item.productSizeCode,
        })) * item.quantity;
    }

    lineItems.push({
      price_data: {
        currency: "huf",
        product_data: { name: item.productName },
        // Stripe expects fillér (smallest unit): 100 fillér = 1 HUF.
        unit_amount: unitPriceHuf * 100,
      },
      quantity: item.quantity,
    });

    // Add a separate print fee line item for items created in the designer.
    // The fee is recomputed from the stored design geometry — the client's
    // `printFee` is display-only and is never read here. It used to be trusted
    // subject to a format check, so omitting the field bought free printing.
    let printFeeHuf = 0;
    if (item.designId) {
      const printFee = await resolvePrintFeeHuf(
        item.source === "local"
          ? {
              source: "local",
              variantId: item.variantId!,
              designId: item.designId,
            }
          : {
              source: "malfini",
              productSizeCode: item.productSizeCode!,
              designId: item.designId,
            }
      );
      if (printFee === null) {
        return NextResponse.json(
          {
            error: isPhotoProduct
              ? `A(z) ${item.productName} terve üres, vagy nem ehhez a mérethez és tájoláshoz készült. Kérjük, nyisd meg újra a tervezőben.`
              : "Nem sikerült kiszámolni a nyomtatási díjat.",
          },
          { status: 400 }
        );
      }
      if (printFee > 0) {
        lineItems.push({
          price_data: {
            currency: "huf",
            product_data: { name: "Egyedi nyomtatás" },
            unit_amount: printFee * 100,
          },
          quantity: item.quantity,
        });
      }
      printFeeHuf = printFee;
    }

    // A photo product's orientation is part of what was ordered: it goes on the line's
    // size ("A3 · Fekvő"), so the emails, the order page and the admin all show it.
    // Read from the design the checkout just validated, never from the client.
    let sizeName = item.sizeName;
    if (isPhotoProduct && item.designId) {
      const orientation = await getDesignOrientation(item.designId);
      if (orientation) sizeName = `${item.sizeName} · ${ORIENTATION_LABELS[orientation]}`;
    }

    const meta: CartItemMeta = {
      source: item.source,
      productName: item.productName,
      colorName: item.colorName,
      sizeName,
      quantity: item.quantity,
      unitPriceHuf,
      printFeeHuf,
      ...(item.designId ? { designId: item.designId } : {}),
    };
    if (item.source === "local") {
      meta.variantId = item.variantId;
    } else {
      meta.productSizeCode = item.productSizeCode;
      meta.productCode = item.productCode;
    }
    cartItemsMeta.push(meta);
  }

  // Kvikk orders: validate the shipping cost against live Kvikk pricing for the resolved
  // parcel weight (recomputing server-side prevents a tampered client price), then add it
  // as a separate line item. Personal pickup is free (cost checked above) — no line item.
  if (shipping.courier && !isPickup) {
    const shippingQuote = await getShippingQuote({
      courier: shipping.courier,
      deliveryPointType:
        shipping.deliveryType === "DELIVERY_POINT"
          ? shipping.deliveryPointType
          : undefined,
      weightGrams: totalWeightGrams,
    });
    if (!shippingQuote || shippingQuote.grossHuf !== shipping.cost) {
      return NextResponse.json(
        { error: "Érvénytelen szállítási díj." },
        { status: 400 }
      );
    }

    const shippingLabel = `${COURIER_LABELS[shipping.courier] ?? shipping.courier} ${
      shipping.deliveryType === "DELIVERY_POINT"
        ? "átvételi pont"
        : "házhozszállítás"
    }`;
    lineItems.push({
      price_data: {
        currency: "huf",
        product_data: { name: shippingLabel },
        unit_amount: shipping.cost * 100,
      },
      quantity: 1,
    });
  }

  // Where the order goes. For a pickup it is the shop's own address (set here, never taken
  // from the client) — the same role a delivery point's address plays for point orders.
  const shippingAddress = isPickup
    ? STORE_ORDER_ADDRESS
    : customer.shippingAddress;

  const cartMetadata = encodeCartItems(cartItemsMeta);
  if (!cartMetadata) {
    return NextResponse.json(
      { error: "Túl hosszú terméknév a kosárban." },
      { status: 400 }
    );
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: lineItems,
    customer_email: customer.email,
    metadata: {
      customerName: customer.name,
      customerPhone: normalizedPhone,
      shippingAddress: JSON.stringify(shippingAddress),
      billing: billingMetadata,
      gdprConsent: String(gdprConsent),
      // Stored with the payment as a record of the ÁSZF acceptance (always true here).
      termsAccepted: "true",
      ...cartMetadata,
      ...(shipping.courier && !isPickup
        ? { shippingCourier: shipping.courier }
        : {}),
      deliveryType: shipping.deliveryType,
      shippingCost: String(shipping.cost),
      shippingWeightGrams: String(totalWeightGrams),
      ...(shipping.deliveryPointType
        ? { deliveryPointType: shipping.deliveryPointType }
        : {}),
      ...(shipping.deliveryPointId
        ? { deliveryPointId: shipping.deliveryPointId }
        : {}),
      ...(shipping.pointName ? { pointName: shipping.pointName } : {}),
      ...(shipping.pointAddress ? { pointAddress: shipping.pointAddress } : {}),
    },
    success_url: `${appUrl}/order/{CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/checkout`,
  });

  if (!session.url) {
    return NextResponse.json(
      { error: "Nem sikerült létrehozni a fizetési munkamenetet." },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: session.url });
}
