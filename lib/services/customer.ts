// Customer statistics for the admin "Vásárlók" pages and the CSV export. The shop has no
// customer accounts: customers are derived from orders on every request (see
// lib/customers/aggregate.ts for the rules). Fine at this shop's order volume; revisit
// with a SQL aggregation if the order count grows into the tens of thousands.

import { prisma } from "@/lib/db";
import { aggregateCustomers, type CustomerAggregation } from "@/lib/customers/aggregate";

/** All customers with their statistics, highest total spend first. */
export async function getCustomerAggregation(): Promise<CustomerAggregation> {
  const orders = await prisma.order.findMany({
    // Unpaid Stripe sessions never count — skip them in the query already.
    where: { status: { not: "PENDING" } },
    select: {
      id: true,
      channel: true,
      status: true,
      createdAt: true,
      customerName: true,
      customerEmail: true,
      billingType: true,
      billingName: true,
      totalAmount: true,
      productName: true,
      productCode: true,
      productSizeCode: true,
      colorName: true,
      sizeName: true,
      designId: true,
      items: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          productName: true,
          productCode: true,
          productSizeCode: true,
          colorName: true,
          sizeName: true,
          quantity: true,
          unitPriceHuf: true,
          printFeeHuf: true,
          designId: true,
        },
      },
    },
  });
  return aggregateCustomers(orders);
}

/** One customer by their URL key, with their orders (newest first), or null. */
export async function getCustomerByKey(key: string) {
  const { customers } = await getCustomerAggregation();
  const customer = customers.find((c) => c.key === key);
  if (!customer) return null;

  const orders = await prisma.order.findMany({
    where: { id: { in: customer.orderIds } },
    orderBy: { createdAt: "desc" },
    include: { items: { orderBy: { position: "asc" } } },
  });
  return { customer, orders };
}
