"use client";

import Link from "next/link";
import { useCartStore, itemKey } from "@/lib/cart/cartStore";
import CartItemRow from "@/components/shop/CartItem";
import PageBand, { BAND_OVERLAP, ORDER_STEPS } from "@/components/shop/PageBand";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";
import { formatHuf } from "@/lib/utils/format";

// Kosár: the lines in one white card, the summary beside them (under them on phones),
// both rising onto the blue band.
export default function CartPage() {
  const items = useCartStore((state) => state.items);
  const totalItems = useCartStore((state) =>
    state.items.reduce((sum, i) => sum + i.quantity, 0),
  );
  const totalPrice = useCartStore((state) =>
    state.items.reduce((sum, i) => sum + (i.price + (i.printFee ?? 0)) * i.quantity, 0),
  );

  if (items.length === 0) {
    return (
      <>
        <PageBand title="Kosár" />
        <div className={`${BAND_OVERLAP} px-4 pb-16`}>
          <div
            className={`mx-auto flex max-w-layout flex-col items-center rounded-3xl bg-white px-6 py-14 text-center ${CARD_SHADOW}`}
          >
            <span className="grid h-16 w-16 place-items-center rounded-full bg-surface text-brand-blue">
              <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
                <path
                  d="M3 4h2.2l2.1 10.2A2 2 0 0 0 9.3 16h8.4a2 2 0 0 0 2-1.6L21 8H6.6"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="20" r="1.5" fill="currentColor" />
                <circle cx="17" cy="20" r="1.5" fill="currentColor" />
              </svg>
            </span>
            <h2 className="mt-5 text-xl font-extrabold text-charcoal-dark">A kosara üres</h2>
            <p className="mt-1.5 text-sm text-muted">
              Válasszon terméket, és tervezze meg a sajátját.
            </p>
            <Link
              href="/products"
              className="mt-6 inline-flex h-12 items-center rounded-full bg-brand-blue px-7 text-[15px] font-bold text-white transition-[filter] hover:brightness-95"
            >
              Termékek böngészése
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageBand
        title="Kosár"
        subtitle={`${totalItems} termék`}
        steps={ORDER_STEPS}
        current={0}
      />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <div className="mx-auto grid max-w-layout grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <ul className={`rounded-3xl bg-white px-4 sm:px-6 ${CARD_SHADOW}`}>
            {items.map((item) => (
              <CartItemRow key={itemKey(item)} item={item} />
            ))}
          </ul>

          <aside className={`rounded-3xl bg-white p-5 sm:p-6 lg:sticky lg:top-[97px] ${CARD_SHADOW}`}>
            <h2 className="text-lg font-extrabold text-charcoal-dark">Összesítő</h2>

            <div className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted">Termékek ({totalItems} db)</span>
                <span className="whitespace-nowrap text-charcoal-dark">{formatHuf(totalPrice)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted">Szállítás</span>
                <span className="text-muted">a következő lépésben</span>
              </div>
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-border-light pt-4">
              <span className="text-base font-bold text-charcoal-dark">Összesen</span>
              <span className="whitespace-nowrap text-2xl font-extrabold text-charcoal-dark">
                {formatHuf(totalPrice)}
              </span>
            </div>
            <p className="mt-1 text-right text-xs text-muted">Az ár tartalmazza az ÁFÁ-t</p>

            <Link
              href="/checkout"
              className="mt-5 flex h-[52px] items-center justify-center rounded-full bg-brand-blue px-6 text-[15px] font-bold text-white transition-[filter] hover:brightness-95"
            >
              Tovább a pénztárhoz
            </Link>
            <Link
              href="/products"
              className="mt-2 flex h-11 items-center justify-center rounded-full text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-charcoal-dark"
            >
              Vásárlás folytatása
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}
