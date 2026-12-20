import { prisma } from "@/lib/db";
import type {
  DeliveryType,
  OrderChannel,
  OrderStatus,
} from "@/lib/generated/prisma/client";
import type { BillingInfo } from "@/lib/checkout/billing";
import { PICKUP_TRANSITION_OVERRIDES } from "@/lib/orders/status";
import { PII_ERASED_SENTINEL } from "@/lib/orders/pii";

export interface CreateOrderItemInput {
  // One of these must be set — never both.
  variantId?: string; // local products (mugs, etc.)
  productSizeCode?: string; // Malfini products — 7-char SKU
  productCode?: string; // Malfini products — 3-char product code
  // Denormalized display fields — always set regardless of source.
  // Required for 8-year retention even if the product is later removed.
  productName: string;
  colorName: string;
  sizeName: string;
  quantity: number;
  unitPriceHuf: number; // gross, as charged
  printFeeHuf: number; // gross per piece, as charged (0 = no design)
  designId?: string; // links the pre-created Design record to this line
}

export interface CreateOrderInput {
  stripeSessionId: string;
  items: CreateOrderItemInput[]; // at least one
  customerName: string;
  customerEmail: string;
  customerPhone?: string; // recipient phone — needed to create the Kvikk shipment
  shippingAddress: {
    address: string;
    city: string;
    postalCode: string;
    country: string;
  };
  billing: BillingInfo; // who the invoice is made out to
  totalAmount: number; // HUF integer (includes shipping cost)
  gdprConsent: boolean;
  shippingCost: number; // HUF integer
  // Shipping — Kvikk orders carry a courier; PERSONAL_PICKUP has none.
  shippingCourier?: string; // Kvikk courier slug (mpl, gls, foxpost, ...)
  deliveryType: DeliveryType; // HOME_DELIVERY | DELIVERY_POINT | PERSONAL_PICKUP
  deliveryPointType?: string; // set for delivery-point orders
  deliveryPointId?: string;
  parcelWeightGrams?: number; // captured at checkout — used when the shipment is created
  pickupPointName?: string; // point display name (delivery-point orders)
  pickupPointAddress?: string;
}

/**
 * Fetches an order by its Stripe session ID, including its line items.
 * Used by the confirmation page and the confirmation email.
 */
export async function getOrderBySessionId(stripeSessionId: string) {
  return prisma.order.findUnique({
    where: { stripeSessionId },
    include: {
      items: {
        orderBy: { position: "asc" },
        // The local product's slug: the confirmation page reports the purchase to
        // analytics with the same item id the product page used (lib/analytics/items.ts).
        include: { variant: { select: { product: { select: { slug: true } } } } },
      },
    },
  });
}

/**
 * Creates an order in the database after Stripe payment confirmation.
 * Must only ever be called from the Stripe webhook handler.
 *
 * Returns the created order, or null if an order for this session already
 * exists (idempotent — Stripe may deliver the same webhook more than once).
 */
export async function createOrder(input: CreateOrderInput) {
  const existing = await prisma.order.findUnique({
    where: { stripeSessionId: input.stripeSessionId },
  });

  if (existing) {
    return existing;
  }

  return prisma.order.create({
    data: {
      stripeSessionId: input.stripeSessionId,
      status: "PAID",
      // Nested create — the order and all its lines are written atomically.
      items: {
        create: input.items.map((item, position) => ({
          position,
          // Source-specific identifiers — one or the other, never both.
          ...(item.variantId ? { variantId: item.variantId } : {}),
          ...(item.productSizeCode
            ? { productSizeCode: item.productSizeCode }
            : {}),
          ...(item.productCode ? { productCode: item.productCode } : {}),
          productName: item.productName,
          colorName: item.colorName,
          sizeName: item.sizeName,
          quantity: item.quantity,
          unitPriceHuf: item.unitPriceHuf,
          printFeeHuf: item.printFeeHuf,
          ...(item.designId ? { designId: item.designId } : {}),
        })),
      },
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      ...(input.customerPhone ? { customerPhone: input.customerPhone } : {}),
      shippingAddress: input.shippingAddress,
      billingType: input.billing.type,
      billingName: input.billing.name,
      ...(input.billing.taxNumber
        ? { billingTaxNumber: input.billing.taxNumber }
        : {}),
      billingAddress: { ...input.billing.address },
      totalAmount: input.totalAmount,
      gdprConsent: input.gdprConsent,
      shippingCost: input.shippingCost,
      ...(input.shippingCourier
        ? { shippingCourier: input.shippingCourier }
        : {}),
      deliveryType: input.deliveryType,
      ...(input.deliveryPointType
        ? { deliveryPointType: input.deliveryPointType }
        : {}),
      ...(input.deliveryPointId
        ? { deliveryPointId: input.deliveryPointId }
        : {}),
      ...(input.parcelWeightGrams
        ? { parcelWeightGrams: input.parcelWeightGrams }
        : {}),
      ...(input.pickupPointName
        ? { pickupPointName: input.pickupPointName }
        : {}),
      ...(input.pickupPointAddress
        ? { pickupPointAddress: input.pickupPointAddress }
        : {}),
    },
  });
}

/**
 * Persists the Kvikk shipment identifiers on an order after the shipment is created.
 */
export async function setOrderShipment(
  orderId: string,
  data: {
    kvikkTrackingNumber: string;
    courierTrackingNumber: string;
    kvikkShipmentId?: string;
  }
) {
  return prisma.order.update({
    where: { id: orderId },
    data: {
      kvikkTrackingNumber: data.kvikkTrackingNumber,
      courierTrackingNumber: data.courierTrackingNumber,
      ...(data.kvikkShipmentId
        ? { kvikkShipmentId: data.kvikkShipmentId }
        : {}),
    },
  });
}

/**
 * Fetches an order by its Kvikk tracking number, or null if none matches.
 * Used by the Kvikk status webhook to branch on delivery type and read the pickup-point
 * display fields for the "ready to collect" notification.
 */
export async function getOrderByKvikkTrackingNumber(
  kvikkTrackingNumber: string
) {
  return prisma.order.findFirst({ where: { kvikkTrackingNumber } });
}

/**
 * Updates the recipient phone on an order (admin correction before the shipment is created).
 * The caller must pass an already-normalized/validated value (see normalizeHungarianPhone) —
 * a malformed phone otherwise fails only at Kvikk shipment-creation time.
 */
export async function updateOrderCustomerPhone(orderId: string, phone: string) {
  return prisma.order.update({
    where: { id: orderId },
    data: { customerPhone: phone },
  });
}

/**
 * Transitions an order to a new status.
 * Enforces the allowed status progression defined by the business rules.
 */
export async function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatus
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error(`Order not found: ${orderId}`);

  const allowed =
    (order.deliveryType === "PERSONAL_PICKUP"
      ? PICKUP_TRANSITION_OVERRIDES[order.status]
      : undefined) ?? allowedTransitions[order.status];
  if (!allowed.includes(newStatus)) {
    throw new Error(
      `Invalid status transition: ${order.status} → ${newStatus}`
    );
  }

  return prisma.order.update({
    where: { id: orderId },
    data: { status: newStatus },
  });
}

/**
 * Returns all orders (optionally of one channel) sorted by creation date descending, with
 * their line items. Used by the admin order list.
 */
export async function getAllOrders(channel?: OrderChannel) {
  return prisma.order.findMany({
    where: channel ? { channel } : undefined,
    orderBy: { createdAt: "desc" },
    include: { items: { orderBy: { position: "asc" } } },
  });
}

/**
 * Returns a single order with its line items and their designs.
 * Used by the admin order detail page.
 */
export async function getOrderById(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: {
          design: true,
          // Photo products: the admin shows the production size from the variant's size.
          variant: { select: { size: true, product: { select: { mockupType: true } } } },
        },
      },
      design: true, // LEGACY single-item orders
      attachments: { orderBy: { createdAt: "asc" } },
    },
  });
}

/**
 * Orders whose shipment (label) has been created but that are not yet on a delivery note
 * (i.e. courier pickup not yet requested). Used by the admin delivery-note batch screen.
 */
export async function getDispatchableOrders() {
  return prisma.order.findMany({
    where: { kvikkTrackingNumber: { not: null }, deliveryNoteId: null },
    orderBy: { createdAt: "asc" },
    include: { items: { orderBy: { position: "asc" } } },
  });
}

/**
 * Marks the given shipments (by Kvikk tracking number) as included on a delivery note,
 * so they are not offered for dispatch again.
 */
export async function markOrdersDispatched(
  trackingNumbers: string[],
  deliveryNoteId: string
) {
  if (trackingNumbers.length === 0) return;
  await prisma.order.updateMany({
    where: { kvikkTrackingNumber: { in: trackingNumbers } },
    data: { deliveryNoteId },
  });
}

/**
 * Applies a shipping status from a Kvikk webhook, matched by Kvikk tracking number.
 * Monotonic + idempotent: only advances forward (… → SHIPPED → COMPLETE), never regresses,
 * and never overrides a terminal CANCELLED/RETURNED state (except a return can still be
 * recorded from a non-terminal state). Returns true if the status actually changed.
 */
export async function applyShipmentStatus(
  kvikkTrackingNumber: string,
  target: "SHIPPED" | "COMPLETE" | "RETURNED"
): Promise<boolean> {
  const order = await prisma.order.findFirst({
    where: { kvikkTrackingNumber },
  });
  if (!order) return false;
  const current = order.status;
  if (current === "CANCELLED" || current === "RETURNED") return false;

  if (target === "RETURNED") {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "RETURNED" },
    });
    return true;
  }

  // Forward-only progression for SHIPPED / COMPLETE.
  const rank: Record<OrderStatus, number> = {
    REQUESTED: 0,
    PENDING: 0,
    PAID: 1,
    IN_PRODUCTION: 2,
    SHIPPED: 3,
    COMPLETE: 4,
    RETURNED: 99,
    CANCELLED: 99,
  };
  if (rank[target] > rank[current]) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: target },
    });
    return true;
  }
  return false;
}

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  REQUESTED: ["IN_PRODUCTION", "CANCELLED"], // ORDER_FORM: accepted after agreeing with the customer
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["IN_PRODUCTION", "CANCELLED"],
  IN_PRODUCTION: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["COMPLETE", "RETURNED"], // RETURNED set by the Kvikk webhook on a `returned` event
  COMPLETE: [],
  RETURNED: [],
  CANCELLED: [],
};

// Sentinel value written to string PII fields after erasure.
export { PII_ERASED_SENTINEL };

/**
 * Nulls all personal data fields on an order (GDPR Art. 17 erasure).
 * The order row itself is retained to satisfy Hungarian tax law (8-year retention).
 * Safe to call multiple times — subsequent calls are no-ops on already-erased orders.
 */
export async function eraseOrderPii(orderId: string) {
  return prisma.order.update({
    where: { id: orderId },
    data: {
      customerName: PII_ERASED_SENTINEL,
      customerEmail: PII_ERASED_SENTINEL,
      customerPhone: PII_ERASED_SENTINEL,
      shippingAddress: {},
      // Billing data too — the issued invoice, kept in Billingo, is the 8-year tax record.
      billingName: PII_ERASED_SENTINEL,
      billingTaxNumber: null,
      billingAddress: {},
      customerNote: null, // ORDER_FORM free text — may name people, addresses
    },
  });
}
