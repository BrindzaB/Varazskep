// Personal-pickup business logic. Kept out of lib/services/order.ts so the order service
// does not pull in the email templates.

import { prisma } from "@/lib/db";
import { sendPersonalPickupReadyEmail } from "@/lib/services/email";

/**
 * Sends the "ready to collect at the shop" email for a personal-pickup order — the admin
 * action once the product is made (no courier, so no Kvikk event does this). Allowed only
 * while the order is paid and not yet collected or cancelled.
 */
export async function notifyPersonalPickupReady(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("A rendelés nem található.");
  if (order.deliveryType !== "PERSONAL_PICKUP") {
    throw new Error("Ez a rendelés nem személyes átvételes.");
  }
  if (order.status !== "PAID" && order.status !== "IN_PRODUCTION") {
    throw new Error("Értesítés csak fizetett, még át nem vett rendelésről küldhető.");
  }

  await sendPersonalPickupReadyEmail({
    orderId: order.id,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
  });
}
