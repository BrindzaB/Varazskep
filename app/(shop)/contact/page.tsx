import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import PageBand, { BAND_OVERLAP } from "@/components/shop/PageBand";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";

export const metadata: Metadata = {
  title: "Kapcsolat – Varázskép",
  description:
    "Látogasson el hozzánk személyesen, vagy keressen minket telefonon és e-mailben. Cím: 2400 Dunaújváros, Dózsa György út 4/c.",
};

const ADDRESS = "2400 Dunaújváros, Dózsa György út 4/c";
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`;

const HOURS = [
  { days: "Hétfő – Csütörtök", time: "8:00–12:00, 13:00–18:00" },
  { days: "Péntek – Vasárnap", time: "Zárva" },
];

// Kapcsolat in the Stúdió language: the blue band, then white cards with a round icon.
export default function ContactPage() {
  return (
    <>
      <PageBand
        title="Kapcsolat"
        subtitle="Kérdése van? Keressen minket, vagy látogasson el hozzánk személyesen!"
      />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <div className="mx-auto grid max-w-layout grid-cols-1 gap-5 md:grid-cols-2">
          <InfoCard icon={ICONS.pin} title="Cím">
            <address className="not-italic">
              <p className="font-semibold text-charcoal-dark">Varázs-kép Kft.</p>
              <p className="mt-1 text-muted">{ADDRESS}</p>
              <p className="text-muted">Tojásház Alagsor</p>
            </address>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-bold text-charcoal-dark transition-colors hover:bg-[#ececef]"
            >
              Útvonaltervezés
              <span aria-hidden="true">↗</span>
            </a>
          </InfoCard>

          <InfoCard icon={ICONS.clock} title="Nyitvatartás">
            <dl className="grid gap-2">
              {HOURS.map(({ days, time }) => (
                <div
                  key={days}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-2xl bg-surface px-4 py-3"
                >
                  <dt className="font-semibold text-charcoal-dark">{days}</dt>
                  <dd className="text-muted">{time}</dd>
                </div>
              ))}
            </dl>
          </InfoCard>

          <InfoCard icon={ICONS.phone} title="Telefon">
            <p className="leading-relaxed text-muted">
              Személyesen vagy telefonon várjuk megkeresését a nyitvatartási időn belül.
            </p>
          </InfoCard>

          <InfoCard icon={ICONS.bag} title="Rendelés leadása">
            <p className="leading-relaxed text-muted">
              Rendeléseit a webshopunkon keresztül adhatja le. Ha kérdése van egy konkrét
              termékkel kapcsolatban, keressen minket személyesen.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/products"
                className="inline-flex h-11 items-center rounded-full bg-brand-blue px-5 text-sm font-bold text-white transition-[filter] hover:brightness-95"
              >
                Termékek
              </Link>
              <Link
                href="/megrendelo-lap"
                className="inline-flex h-11 items-center rounded-full bg-surface px-5 text-sm font-bold text-charcoal-dark transition-colors hover:bg-[#ececef]"
              >
                Megrendelő lap
              </Link>
            </div>
          </InfoCard>
        </div>
      </div>
    </>
  );
}

function InfoCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className={`rounded-3xl bg-white p-6 sm:p-7 ${CARD_SHADOW}`}>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-surface text-brand-blue">
          {icon}
        </span>
        <h2 className="text-lg font-extrabold text-charcoal-dark">{title}</h2>
      </div>
      {children}
    </section>
  );
}

const iconClass = "h-5 w-5";

const ICONS = {
  pin: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path
        d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7Zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path
        d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1 5v6l5 3 1-1.7-4-2.4V7Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  ),
  phone: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path
        d="M6.6 10.8a15.5 15.5 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1Z"
        fill="currentColor"
      />
    </svg>
  ),
  bag: (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <path
        d="M6 7V6a6 6 0 0 1 12 0v1h3l-1 14H4L3 7Zm2 0h8V6a4 4 0 0 0-8 0Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  ),
};
