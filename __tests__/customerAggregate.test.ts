import { describe, it, expect } from "vitest";
import {
  aggregateCustomers,
  customerKey,
  customerTotals,
  filterCustomers,
  normalizeEmail,
  sortCustomers,
  type CustomerOrderInput,
} from "@/lib/customers/aggregate";

let seq = 0;

function order(overrides: Partial<CustomerOrderInput> = {}): CustomerOrderInput {
  seq++;
  return {
    id: `order-${seq}`,
    channel: "WEBSHOP",
    status: "PAID",
    createdAt: new Date("2026-06-01T10:00:00Z"),
    customerName: "Kiss Anna",
    customerEmail: "anna@example.com",
    billingType: "PRIVATE",
    billingName: "Kiss Anna",
    totalAmount: 10000,
    items: [],
    productName: "",
    productCode: null,
    productSizeCode: null,
    colorName: "",
    sizeName: "",
    designId: null,
    ...overrides,
  };
}

function item(productName: string, quantity: number) {
  seq++;
  return {
    id: `item-${seq}`,
    productName,
    productCode: null,
    productSizeCode: null,
    colorName: "Fekete",
    sizeName: "M",
    quantity,
    unitPriceHuf: 3000,
    printFeeHuf: 0,
    designId: null,
  };
}

const NOW = new Date("2026-12-19T12:00:00Z");

describe("normalizeEmail / customerKey", () => {
  it("ignores case and surrounding spaces", () => {
    expect(normalizeEmail("  Anna@Example.COM ")).toBe("anna@example.com");
    expect(customerKey("  Anna@Example.COM ")).toBe(customerKey("anna@example.com"));
  });

  it("gives a 16-character hex key that does not contain the email", () => {
    const key = customerKey("anna@example.com");
    expect(key).toMatch(/^[0-9a-f]{16}$/);
    expect(customerKey("bela@example.com")).not.toBe(key);
  });
});

describe("aggregateCustomers", () => {
  it("groups orders by normalized email", () => {
    const { customers } = aggregateCustomers([
      order({ customerEmail: "anna@example.com" }),
      order({ customerEmail: " ANNA@example.com" }),
      order({ customerEmail: "bela@example.com", customerName: "Nagy Béla" }),
    ]);
    expect(customers).toHaveLength(2);
    expect(customers.find((c) => c.email === "anna@example.com")?.purchaseCount).toBe(2);
  });

  it("leaves out unpaid PENDING orders entirely", () => {
    const { customers } = aggregateCustomers([
      order({ status: "PENDING", customerEmail: "ghost@example.com" }),
      order({ status: "PENDING" }),
      order(),
    ]);
    expect(customers).toHaveLength(1);
    expect(customers[0].orderIds).toHaveLength(1);
  });

  it("counts only paid, not undone orders as purchases and in the spend", () => {
    const { customers } = aggregateCustomers([
      order({ status: "PAID", totalAmount: 1000 }),
      order({ status: "IN_PRODUCTION", totalAmount: 2000 }),
      order({ status: "SHIPPED", totalAmount: 3000 }),
      order({ status: "COMPLETE", totalAmount: 4000 }),
      order({ status: "CANCELLED", totalAmount: 50000 }),
      order({ status: "RETURNED", totalAmount: 60000 }),
    ]);
    const [anna] = customers;
    expect(anna.purchaseCount).toBe(4);
    expect(anna.totalSpentHuf).toBe(10000);
    expect(anna.averageOrderHuf).toBe(2500);
    // Undone orders are still listed for the customer.
    expect(anna.orderIds).toHaveLength(6);
  });

  it("counts ORDER_FORM requests separately and not as purchases", () => {
    const { customers } = aggregateCustomers([
      order({ channel: "ORDER_FORM", status: "REQUESTED", totalAmount: null }),
      order({ channel: "ORDER_FORM", status: "CANCELLED", totalAmount: null }),
    ]);
    const [anna] = customers;
    expect(anna.requestCount).toBe(1);
    expect(anna.purchaseCount).toBe(0);
    expect(anna.totalSpentHuf).toBe(0);
    expect(anna.averageOrderHuf).toBeNull();
    expect(anna.firstPurchaseAt).toBeNull();
  });

  it("never counts an accepted ORDER_FORM order as a purchase", () => {
    const { customers } = aggregateCustomers([
      order({ channel: "ORDER_FORM", status: "IN_PRODUCTION", totalAmount: null, items: [item("Póló", 20)] }),
      order({ channel: "ORDER_FORM", status: "COMPLETE", totalAmount: null }),
    ]);
    const [anna] = customers;
    expect(anna.purchaseCount).toBe(0);
    expect(anna.requestCount).toBe(2);
    expect(anna.averageOrderHuf).toBeNull();
    expect(anna.topProducts).toEqual([]);
    expect(customerTotals(customers).buyerCount).toBe(0);
  });

  it("counts orders without an email apart instead of merging them", () => {
    const result = aggregateCustomers([order({ customerEmail: "" }), order({ customerEmail: "  " }), order()]);
    expect(result.ordersWithoutEmail).toBe(2);
    expect(result.customers).toHaveLength(1);
  });

  it("leaves out GDPR-erased orders instead of merging them into one customer", () => {
    const erased = { customerEmail: "[törölve]", customerName: "[törölve]" };
    const result = aggregateCustomers([order(erased), order(erased), order()]);
    expect(result.erasedOrders).toBe(2);
    expect(result.customers.map((c) => c.email)).toEqual(["anna@example.com"]);
  });

  it("takes the name from the newest order and dates from the purchases", () => {
    const cancelled = order({
      createdAt: new Date("2026-07-01"),
      status: "CANCELLED",
      customerName: "Kiss-Szabó Anna",
    });
    const { customers } = aggregateCustomers([
      order({ createdAt: new Date("2026-01-10"), customerName: "Kiss Anna" }),
      order({ createdAt: new Date("2026-05-10"), customerName: "Kiss-Szabó Anna" }),
      order({ createdAt: new Date("2026-03-10") }),
      cancelled,
    ]);
    const [anna] = customers;
    expect(anna.name).toBe("Kiss-Szabó Anna");
    expect(anna.firstPurchaseAt).toEqual(new Date("2026-01-10"));
    expect(anna.lastPurchaseAt).toEqual(new Date("2026-05-10"));
    expect(anna.lastActivityAt).toEqual(new Date("2026-07-01"));
    expect(anna.orderIds[0]).toBe(cancelled.id); // newest first
  });

  it("marks a customer as company with the newest company billing name", () => {
    const { customers } = aggregateCustomers([
      order({ createdAt: new Date("2026-01-01"), billingType: "COMPANY", billingName: "Régi Kft." }),
      order({ createdAt: new Date("2026-02-01"), billingType: "COMPANY", billingName: "Új Kft." }),
      order({ createdAt: new Date("2026-03-01"), billingType: "PRIVATE" }),
    ]);
    expect(customers[0].isCompany).toBe(true);
    expect(customers[0].companyName).toBe("Új Kft.");
  });

  it("sums product quantities over purchases only, legacy lines counting once", () => {
    const { customers } = aggregateCustomers([
      order({ items: [item("Póló", 3), item("Bögre", 1)] }),
      order({ items: [item("Bögre", 2)] }),
      order({ status: "CANCELLED", items: [item("Párna", 10)] }),
      order({ productName: "Pulóver", colorName: "Szürke", sizeName: "L" }), // legacy
    ]);
    expect(customers[0].topProducts).toEqual([
      { productName: "Bögre", quantity: 3 },
      { productName: "Póló", quantity: 3 },
      { productName: "Pulóver", quantity: 1 },
    ]);
  });

  it("orders customers by total spend", () => {
    const { customers } = aggregateCustomers([
      order({ customerEmail: "kicsi@example.com", totalAmount: 1000 }),
      order({ customerEmail: "nagy@example.com", totalAmount: 90000 }),
    ]);
    expect(customers.map((c) => c.email)).toEqual(["nagy@example.com", "kicsi@example.com"]);
  });
});

describe("filters, sorting and totals", () => {
  const { customers } = aggregateCustomers([
    // returning private customer, recent
    order({ customerEmail: "anna@example.com", createdAt: new Date("2026-12-01"), totalAmount: 5000 }),
    order({ customerEmail: "anna@example.com", createdAt: new Date("2026-11-01"), totalAmount: 5000 }),
    // one-off company customer, inactive (last purchase > 90 days ago)
    order({
      customerEmail: "ceg@example.com",
      createdAt: new Date("2026-05-01"),
      billingType: "COMPANY",
      billingName: "Példa Kft.",
      totalAmount: 50000,
    }),
    // order-form request only, never bought
    order({
      customerEmail: "keres@example.com",
      channel: "ORDER_FORM",
      status: "REQUESTED",
      totalAmount: null,
      createdAt: new Date("2026-12-15"),
    }),
  ]);
  const emails = (list: typeof customers) => list.map((c) => c.email);

  it("filters returning, company and inactive customers", () => {
    expect(emails(filterCustomers(customers, "all", NOW))).toHaveLength(3);
    expect(emails(filterCustomers(customers, "returning", NOW))).toEqual(["anna@example.com"]);
    expect(emails(filterCustomers(customers, "company", NOW))).toEqual(["ceg@example.com"]);
    // A customer who never bought is not "inactive".
    expect(emails(filterCustomers(customers, "inactive", NOW))).toEqual(["ceg@example.com"]);
  });

  it("sorts by spend, purchase count and recent activity", () => {
    expect(emails(sortCustomers(customers, "spent"))[0]).toBe("ceg@example.com");
    expect(emails(sortCustomers(customers, "orders"))[0]).toBe("anna@example.com");
    expect(emails(sortCustomers(customers, "recent"))[0]).toBe("keres@example.com");
  });

  it("computes the summary cards over buyers only", () => {
    expect(customerTotals(customers)).toEqual({
      buyerCount: 2,
      returningRate: 0.5,
      averageOrderHuf: 20000, // 60 000 Ft / 3 purchases
      revenueHuf: 60000,
    });
  });

  it("returns empty totals when nobody bought yet", () => {
    expect(customerTotals([])).toEqual({
      buyerCount: 0,
      returningRate: null,
      averageOrderHuf: null,
      revenueHuf: 0,
    });
  });
});
