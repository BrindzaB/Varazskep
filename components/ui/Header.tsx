"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCartStore } from "@/lib/cart/cartStore";

const navItems = [
  { label: "Főoldal", href: "/" },
  { label: "Termékek", href: "/products" },
  { label: "Minták", href: "/mintak" },
  { label: "Tervező", href: "/designer" },
  { label: "Kapcsolat", href: "/contact" },
];

// A product page counts as Termékek, the order form as nothing.
function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

// Stúdió header: frosted white bar, the nav as a segmented pill, round cart and menu
// buttons. Its height stays 72px + 1px border: the sticky asides (top-[97px]) and the
// designer's rail (top-[81px]) sit just below it.
export default function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, i) => sum + i.quantity, 0),
  );

  // Close the phone menu on navigation and on Escape.
  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-black/[0.06] bg-white/85 backdrop-blur-xl backdrop-saturate-150">
      {/* In the designer the bar spans the window, like the full-window workbench under it. */}
      <div
        className={`mx-auto flex h-[72px] max-w-wide items-center justify-between gap-4 px-4 ${
          isActive(pathname, "/designer") ? "lg:max-w-none lg:px-6" : ""
        }`}
      >
        <Link href="/" aria-label="Varázskép főoldal" className="flex-none">
          <Image
            src="/Fekvo-logo.svg"
            alt="Varázskép"
            width={140}
            height={40}
            priority
            unoptimized
            className="h-9 w-auto sm:h-10"
          />
        </Link>

        <nav aria-label="Fő navigáció" className="hidden md:block">
          <ul className="flex items-center gap-1 rounded-full bg-surface p-1">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-10 items-center rounded-full px-5 text-sm font-semibold transition-colors lg:px-8 ${
                      active
                        ? "bg-white text-brand-blue shadow-[0_1px_4px_rgb(16_24_40/0.10)]"
                        : "text-muted hover:text-charcoal-dark"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex flex-none items-center gap-2">
          <Link
            href="/cart"
            aria-label={cartCount > 0 ? `Kosár, ${cartCount} termék` : "Kosár"}
            aria-current={pathname === "/cart" ? "page" : undefined}
            className={`relative grid h-11 w-11 place-items-center rounded-full transition-colors ${
              pathname === "/cart"
                ? "bg-charcoal-dark text-white"
                : "bg-surface text-charcoal-dark hover:bg-[#ececef]"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" aria-hidden="true">
              <path
                d="M3 4h2.2l2.1 10.2A2 2 0 0 0 9.3 16h8.4a2 2 0 0 0 2-1.6L21 8H6.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="10" cy="20" r="1.5" fill="currentColor" />
              <circle cx="17" cy="20" r="1.5" fill="currentColor" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-violet px-1 text-[11px] font-bold text-white ring-2 ring-white">
                {cartCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full bg-surface text-charcoal-dark transition-colors hover:bg-[#ececef] md:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "Menü bezárása" : "Menü megnyitása"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
          >
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" aria-hidden="true">
              <path
                d={mobileOpen ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Phone menu: a card dropping below the bar, over a dimmed page. */}
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Menü bezárása"
            tabIndex={-1}
            className="fixed inset-x-0 bottom-0 top-[73px] cursor-default bg-black/20 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <nav
            id="mobile-menu"
            aria-label="Fő navigáció"
            className="absolute inset-x-3 top-full mt-2 rounded-3xl bg-white p-2 shadow-[0_12px_40px_rgb(16_24_40/0.16)] md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {navItems.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={`flex h-12 items-center justify-between rounded-2xl px-4 text-base font-semibold transition-colors ${
                        active
                          ? "bg-surface text-brand-blue"
                          : "text-charcoal-dark hover:bg-surface"
                      }`}
                    >
                      {item.label}
                      {active && <span className="h-2 w-2 rounded-full bg-brand-blue" aria-hidden="true" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </>
      )}
    </header>
  );
}
