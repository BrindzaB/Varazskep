"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import CartItemImage from "@/components/shop/CartItemImage";
import { useCartStore, itemKey, type CartItem } from "@/lib/cart/cartStore";
import { designerEditHref } from "@/lib/cart/editLink";
import { formatHuf } from "@/lib/utils/format";

interface CartItemProps {
  item: CartItem;
}

// Where the line's name leads: a designed line back into the designer to edit it, a plain
// product to its detail page.
function lineHref(item: CartItem): string | null {
  return designerEditHref(item) ?? productHref(item);
}

function productHref(item: CartItem): string | null {
  if (item.source === "malfini" && item.productCode) return `/products/malfini/${item.productCode}`;
  if (item.source === "local" && item.productSlug) return `/products/${item.productSlug}`;
  return null;
}

// One line of the cart card: photo tile, name and options, the unit price (split into
// product and print when designed), then a capsule quantity stepper, the line total and a
// round remove button. Phones put that row under photo and text.
export default function CartItemRow({ item }: CartItemProps) {
  const { updateQuantity, removeItem } = useCartStore();
  const key = itemKey(item);
  const unitPrice = item.price + (item.printFee ?? 0);
  const href = lineHref(item);
  const editHref = designerEditHref(item);

  return (
    <li className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-3 border-b border-border-light py-5 last:border-0 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:items-center">
      {/* White tile: the garment photos have a white ground of their own. A designed line's
          picture opens it in the designer too. */}
      <LineLink
        href={editHref}
        label={`${item.productName} szerkesztése`}
        className="block aspect-square overflow-hidden rounded-2xl bg-white"
      >
        <CartItemImage
          item={item}
          alt={item.productName}
          fallback={
            <div className="flex h-full w-full items-center justify-center text-border-medium">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
            </div>
          }
        />
      </LineLink>

      <div className="min-w-0">
        <p className="text-[15px] font-bold leading-snug text-charcoal-dark">
          {href ? (
            <Link href={href} className="text-charcoal-dark hover:text-brand-blue">
              {item.productName}
            </Link>
          ) : (
            item.productName
          )}
        </p>
        <p className="mt-0.5 text-[13px] text-muted">
          {[item.colorName, item.sizeName].filter(Boolean).join(" · ")}
          {item.designId && (
            <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-semibold text-brand-blue">
              Saját terv
            </span>
          )}

        </p>
        <p className="mt-1 text-[13px] text-muted">
          {item.printFee
            ? `${formatHuf(item.price)} + nyomtatás ${formatHuf(item.printFee)}`
            : `${formatHuf(item.price)} / db`}
        </p>
        {editHref && (
          <Link
            href={editHref}
            className="mt-1 inline-block text-[13px] font-semibold text-brand-blue hover:underline"
          >
            Terv szerkesztése
          </Link>
        )}
      </div>

      {/* Phones: a full-width row under photo and text — stepper left, total and remove
          right. sm+: the third column. */}
      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end sm:gap-5">
        <div className="flex h-10 items-center gap-1 rounded-full bg-surface p-1">
          <button
            type="button"
            onClick={() => updateQuantity(key, item.quantity - 1)}
            aria-label="Mennyiség csökkentése"
            className="grid h-8 w-8 place-items-center rounded-full text-lg leading-none text-charcoal-dark transition-colors hover:bg-white"
          >
            −
          </button>
          <span className="min-w-[1.75rem] text-center text-sm font-bold text-charcoal-dark" aria-live="polite">
            {item.quantity}
          </span>
          <button
            type="button"
            onClick={() => updateQuantity(key, item.quantity + 1)}
            aria-label="Mennyiség növelése"
            className="grid h-8 w-8 place-items-center rounded-full text-lg leading-none text-charcoal-dark transition-colors hover:bg-white"
          >
            +
          </button>
        </div>

        <span className="flex items-center gap-2 sm:gap-5">
          <span className="whitespace-nowrap text-right text-base font-extrabold text-charcoal-dark sm:min-w-[88px]">
            {formatHuf(unitPrice * item.quantity)}
          </span>
          <button
            type="button"
            onClick={() => removeItem(key)}
            aria-label={`${item.productName} eltávolítása`}
            title="Eltávolítás"
            className="grid h-9 w-9 flex-none place-items-center rounded-full text-muted transition-colors hover:bg-[#fde8e8] hover:text-error"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path d="M9 3h6l1 2h4v2H4V5h4Zm-3 6h12l-1 12H7Z" fill="currentColor" />
            </svg>
          </button>
        </span>
      </div>
    </li>
  );
}

// The photo tile: a link when the line can be reopened in the designer, else a plain box.
function LineLink({
  href,
  label,
  className,
  children,
}: {
  href: string | null;
  label: string;
  className: string;
  children: ReactNode;
}) {
  return href ? (
    <Link href={href} aria-label={label} className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}
