// Builds per-customer statistics from orders. The shop has no customer accounts, so a
// customer is identified by their order email (trimmed, lower-cased). Pure functions — no
// DB imports — so the admin pages, the CSV export and the tests share one set of rules.

import { createHmac } from "node:crypto";
import type { BillingType, OrderChannel, OrderStatus } from "@/lib/generated/prisma/client";
import { getOrderLines } from "@/lib/orders/lines";
import { PII_ERASED_SENTINEL } from "@/lib/orders/pii";

// Webshop orders that count as a purchase: paid and not undone. PENDING is an unpaid
// Stripe session, CANCELLED and RETURNED were undone. ORDER_FORM orders are never
// purchases here, even once accepted (IN_PRODUCTION…): they carry no price in the system —
// the shop settles them outside it — so they are counted apart as requests.
export const PURCHASE_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "PAID",
  "IN_PRODUCTION",
  "SHIPPED",
  "COMPLETE",
]);

/** A customer counts as inactive when their last purchase is older than this. */
export const INACTIVE_AFTER_DAYS = 90;

const TOP_PRODUCTS = 5;

export interface CustomerOrderInput {
  id: string;
  channel: OrderChannel;
  status: OrderStatus;
  createdAt: Date;
  customerName: string;
  customerEmail: string;
  billingType: BillingType | null;
  billingName: string | null;
  totalAmount: number | null; // HUF incl. shipping; null for ORDER_FORM
  items: {
    id: string;
    productName: string;
    productCode: string | null;
    productSizeCode: string | null;
    colorName: string;
    sizeName: string;
    quantity: number;
    unitPriceHuf: number | null;
    printFeeHuf: number | null;
    designId: string | null;
  }[];
  // LEGACY single-item fields (see lib/orders/lines.ts)
  productName: string;
  productCode: string | null;
  productSizeCode: string | null;
  colorName: string;
  sizeName: string;
  designId: string | null;
}

export interface CustomerSummary {
  /** Stable URL key — a hash, so the email never appears in URLs or server logs. */
  key: string;
  email: string;
  name: string; // from the customer's most recent order
  isCompany: boolean;
  companyName: string | null; // most recent company billing name
  purchaseCount: number;
  totalSpentHuf: number; // sum of purchase totals, shipping included
  averageOrderHuf: number | null; // null when no purchase yet
  firstPurchaseAt: Date | null;
  lastPurchaseAt: Date | null;
  lastActivityAt: Date; // most recent order of any kind (requests, cancelled ones too)
  requestCount: number; // ORDER_FORM orders (requested or accepted), not cancelled
  orderIds: string[]; // every order shown for the customer, newest first
  topProducts: { productName: string; quantity: number }[]; // from purchases only
}

export interface CustomerAggregation {
  customers: CustomerSummary[]; // highest total spend first
  ordersWithoutEmail: number; // orders with an empty email — cannot be assigned to anyone
  erasedOrders: number; // orders whose personal data was erased (GDPR) — left out
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Keyed with a server secret, so a key seen in a log or browser history cannot be checked
// against a guessed email. JWT_SECRET is always set where the admin works (it signs logins).
export function customerKey(email: string): string {
  return createHmac("sha256", process.env.JWT_SECRET ?? "")
    .update(normalizeEmail(email))
    .digest("hex")
    .slice(0, 16);
}

export function isPurchase(order: Pick<CustomerOrderInput, "channel" | "status">): boolean {
  return order.channel === "WEBSHOP" && PURCHASE_STATUSES.has(order.status);
}

/**
 * Groups orders by customer email. Unpaid Stripe sessions (PENDING) are left out
 * entirely: someone who only abandoned a checkout never became a customer. Orders whose
 * personal data was erased are left out too, and counted.
 */
export function aggregateCustomers(orders: CustomerOrderInput[]): CustomerAggregation {
  const byEmail = new Map<string, CustomerOrderInput[]>();
  let ordersWithoutEmail = 0;
  let erasedOrders = 0;

  for (const order of orders) {
    if (order.status === "PENDING") continue;
    // An erased order must not be grouped: every erased order shares the same sentinel.
    if (order.customerEmail === PII_ERASED_SENTINEL) {
      erasedOrders++;
      continue;
    }
    const email = normalizeEmail(order.customerEmail);
    if (email === "") {
      ordersWithoutEmail++;
      continue;
    }
    const list = byEmail.get(email);
    if (list) list.push(order);
    else byEmail.set(email, [order]);
  }

  const customers = Array.from(byEmail, ([email, list]) => summarize(email, list));
  customers.sort(
    (a, b) =>
      b.totalSpentHuf - a.totalSpentHuf ||
      b.lastActivityAt.getTime() - a.lastActivityAt.getTime(),
  );
  return { customers, ordersWithoutEmail, erasedOrders };
}

function summarize(email: string, orders: CustomerOrderInput[]): CustomerSummary {
  const newestFirst = [...orders].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
  const latest = newestFirst[0];
  const purchases = newestFirst.filter(isPurchase);
  const latestCompany = newestFirst.find((o) => o.billingType === "COMPANY");

  const totalSpentHuf = purchases.reduce((sum, o) => sum + (o.totalAmount ?? 0), 0);

  const productQty = new Map<string, number>();
  for (const order of purchases) {
    for (const line of getOrderLines(order)) {
      // Legacy orders never stored a quantity: count the line once.
      productQty.set(line.productName, (productQty.get(line.productName) ?? 0) + (line.quantity ?? 1));
    }
  }
  const topProducts = Array.from(productQty, ([productName, quantity]) => ({ productName, quantity }))
    .sort((a, b) => b.quantity - a.quantity || a.productName.localeCompare(b.productName, "hu"))
    .slice(0, TOP_PRODUCTS);

  return {
    key: customerKey(email),
    email,
    name: latest.customerName,
    isCompany: latestCompany !== undefined,
    companyName: latestCompany?.billingName ?? null,
    purchaseCount: purchases.length,
    totalSpentHuf,
    averageOrderHuf: purchases.length > 0 ? Math.round(totalSpentHuf / purchases.length) : null,
    firstPurchaseAt: purchases.at(-1)?.createdAt ?? null,
    lastPurchaseAt: purchases[0]?.createdAt ?? null,
    lastActivityAt: latest.createdAt,
    requestCount: newestFirst.filter((o) => o.channel === "ORDER_FORM" && o.status !== "CANCELLED")
      .length,
    orderIds: newestFirst.map((o) => o.id),
    topProducts,
  };
}

// ── List filters, sorting and totals ────────────────────────────────────────────────

export type CustomerFilter = "all" | "returning" | "company" | "inactive";
export type CustomerSort = "spent" | "orders" | "recent";

export function isInactive(customer: CustomerSummary, now: Date): boolean {
  if (!customer.lastPurchaseAt) return false;
  const days = (now.getTime() - customer.lastPurchaseAt.getTime()) / 86_400_000;
  return days > INACTIVE_AFTER_DAYS;
}

export function filterCustomers(
  customers: CustomerSummary[],
  filter: CustomerFilter,
  now: Date,
): CustomerSummary[] {
  switch (filter) {
    case "returning":
      return customers.filter((c) => c.purchaseCount >= 2);
    case "company":
      return customers.filter((c) => c.isCompany);
    case "inactive":
      return customers.filter((c) => isInactive(c, now));
    default:
      return customers;
  }
}

export function sortCustomers(customers: CustomerSummary[], sort: CustomerSort): CustomerSummary[] {
  const sorted = [...customers];
  switch (sort) {
    case "orders":
      return sorted.sort(
        (a, b) => b.purchaseCount - a.purchaseCount || b.totalSpentHuf - a.totalSpentHuf,
      );
    case "recent":
      return sorted.sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
    default:
      return sorted.sort((a, b) => b.totalSpentHuf - a.totalSpentHuf);
  }
}

export interface CustomerTotals {
  buyerCount: number; // customers with at least one purchase
  returningRate: number | null; // share of buyers with 2+ purchases, 0–1
  averageOrderHuf: number | null;
  revenueHuf: number; // shipping included
}

export function customerTotals(customers: CustomerSummary[]): CustomerTotals {
  const buyers = customers.filter((c) => c.purchaseCount > 0);
  const purchaseCount = buyers.reduce((sum, c) => sum + c.purchaseCount, 0);
  const revenueHuf = buyers.reduce((sum, c) => sum + c.totalSpentHuf, 0);
  return {
    buyerCount: buyers.length,
    returningRate:
      buyers.length > 0 ? buyers.filter((c) => c.purchaseCount >= 2).length / buyers.length : null,
    averageOrderHuf: purchaseCount > 0 ? Math.round(revenueHuf / purchaseCount) : null,
    revenueHuf,
  };
}
