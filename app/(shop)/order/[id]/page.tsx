import type { Metadata } from "next";
import Link from "next/link";
import { getOrderBySessionId } from "@/lib/services/order";
import { formatHuf } from "@/lib/utils/format";
import {
  describeShipping,
  formatShippingCost,
} from "@/lib/shipping/display";
import { STORE_HOURS_LINES } from "@/lib/shop/storeInfo";
import CartClearer from "@/components/shop/CartClearer";
import OrderPendingRefresh from "@/components/shop/OrderPendingRefresh";
import PurchaseTracker from "@/components/analytics/PurchaseTracker";
import { orderItemToTracked } from "@/lib/analytics/items";
import type { PurchaseData } from "@/lib/analytics/track";
import { getOrderLines } from "@/lib/orders/lines";
import { formatBillingLines, type BillingAddress } from "@/lib/checkout/billing";

export const metadata: Metadata = {
  title: "Rendelés visszaigazolás – Varázskép",
};

interface Props {
  params: { id: string };
}

export default async function OrderConfirmationPage({ params }: Props) {
  // params.id is the Stripe session ID (cs_...)
  const order = await getOrderBySessionId(params.id);

  if (!order) {
    // The webhook may not have arrived yet — show a processing state.
    return (
      <section className="px-4 py-16">
        <CartClearer />
        <OrderPendingRefresh />
        <div className="mx-auto max-w-content text-center">
          <div className="mb-6 text-5xl">⏳</div>
          <h1 className="mb-4 text-3xl font-bold text-charcoal">
            Rendelésed feldolgozás alatt...
          </h1>
          <p className="mb-8 text-muted">
            A fizetés sikeres volt. A rendelés rögzítése folyamatban van -
            hamarosan megérkezik a visszaigazoló e-mail.
          </p>
          <Link
            href="/"
            className="inline-block rounded-sm bg-charcoal px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-charcoal-dark"
          >
            Vissza a főoldalra
          </Link>
        </div>
      </section>
    );
  }

  const shippingAddress = order.shippingAddress as {
    address: string;
    city: string;
    postalCode: string;
    country: string;
  };

  // Reported to analytics once per order (PurchaseTracker); value is the paid total.
  const purchase: PurchaseData = {
    orderId: order.id,
    value: order.totalAmount ?? 0,
    shipping: order.shippingCost,
    items: order.items.map(orderItemToTracked),
  };

  const shipping = describeShipping(order);
  const lines = getOrderLines(order);
  const billingLines =
    order.billingType && order.billingName && order.billingAddress
      ? formatBillingLines({
          type: order.billingType,
          name: order.billingName,
          ...(order.billingTaxNumber
            ? { taxNumber: order.billingTaxNumber }
            : {}),
          address: order.billingAddress as unknown as BillingAddress,
        })
      : null;

  return (
    <section className="px-4 py-16">
      <CartClearer />
      <PurchaseTracker purchase={purchase} />
      <div className="mx-auto max-w-content">
        {/* Success header */}
        <div className="mb-10 text-center">
          <div className="mb-4 text-5xl">✓</div>
          <h1 className="mb-2 text-3xl font-bold text-charcoal">
            Köszönjük a rendelésed!
          </h1>
          <p className="text-muted">
            A visszaigazlást elküldtük a{" "}
            <span className="font-medium text-charcoal">
              {order.customerEmail}
            </span>{" "}
            e-mail címre.
          </p>
        </div>

        {/* Order details card */}
        <div className="rounded border border-border-light bg-white p-8">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-base font-semibold text-charcoal">
              Rendelés részletei
            </h2>
            <span className="text-xs text-muted">
              #{order.id.slice(-8).toUpperCase()}
            </span>
          </div>

          <div className="space-y-4">
            {/* Products */}
            <div className="space-y-3 border-b border-border-light pb-4">
              {lines.map((line) => (
                <div key={line.key} className="flex justify-between gap-4">
                  <div>
                    <p className="font-medium text-charcoal">
                      {line.productName}
                      {line.quantity !== null && ` × ${line.quantity}`}
                      {line.productCode && (
                        <span className="ml-2 font-mono text-xs text-muted">
                          {line.productCode}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-muted">
                      {line.colorName}, {line.sizeName}
                      {line.printFeeHuf !== null &&
                        line.printFeeHuf > 0 &&
                        " · egyedi nyomtatással"}
                    </p>
                  </div>
                  {line.quantity !== null &&
                    line.unitPriceHuf !== null &&
                    line.printFeeHuf !== null && (
                      <p className="shrink-0 font-medium text-charcoal">
                        {formatHuf(
                          (line.unitPriceHuf + line.printFeeHuf) * line.quantity
                        )}
                      </p>
                    )}
                </div>
              ))}
            </div>

            {/* Shipping method */}
            <div>
              <p className="mb-1 text-sm font-medium text-charcoal">
                Szállítási mód
              </p>
              <p className="text-sm text-muted">
                {shipping.methodLabel} - {formatShippingCost(order.shippingCost)}
              </p>
              {shipping.isPersonalPickup ? (
                <>
                  <p className="mt-0.5 text-sm text-muted">
                    {shipping.pointName} · {shipping.pointAddress}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">
                    {STORE_HOURS_LINES.join(" · ")}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    E-mailben értesítünk, amint a rendelésed átvehető.
                  </p>
                </>
              ) : shipping.isDeliveryPoint && shipping.pointName ? (
                <p className="mt-0.5 text-sm text-muted">
                  {shipping.pointName}
                  {shipping.pointAddress && ` · ${shipping.pointAddress}`}
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-muted">
                  {shippingAddress.postalCode} {shippingAddress.city},{" "}
                  {shippingAddress.address}
                </p>
              )}
            </div>

            {/* Billing data */}
            {billingLines && (
              <div>
                <p className="mb-1 text-sm font-medium text-charcoal">
                  Számlázási adatok
                </p>
                {billingLines.map((line, i) => (
                  <p key={i} className="text-sm text-muted">
                    {line}
                  </p>
                ))}
              </div>
            )}

            {/* Total */}
            <div className="flex justify-between border-t border-border-light pt-4">
              <span className="font-semibold text-charcoal">Összesen</span>
              <span className="font-semibold text-charcoal">
                {/* Reached via a Stripe session, so always a paid webshop order. */}
                {formatHuf(order.totalAmount ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-8 text-center">
          <Link
            href="/"
            className="inline-block rounded-sm bg-charcoal px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-charcoal-dark"
          >
            Vissza a főoldalra
          </Link>
        </div>
      </div>
    </section>
  );
}
