"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";

// Print products the shop makes but the webshop does not sell yet: each card leads to the
// Termékek page.
const PRINTS = [
  { src: "/images/Termekek_puzzle.jpg", label: "Puzzle" },
  { src: "/images/Termekek_vaszonkep.jpg", label: "Vászonkép" },
  { src: "/images/Termekek_matrica.jpg", label: "Matrica" },
  { src: "/images/Termekek_naptar.jpg", label: "Naptár" },
  { src: "/images/Termekek_hutomagnes.jpg", label: "Hűtőmágnes" },
  { src: "/images/Termekek_egerpad.jpg", label: "Egérpad" },
  { src: "/images/Termekek_fotonyomtatas.jpg", label: "Fotónyomtatás" },
  { src: "/images/Termekek_nyakpant.jpg", label: "Nyakpánt" },
  { src: "/images/Termekek_sportmez.jpg", label: "Sportmez" },
  { src: "/images/Termekek_munkaruha.jpg", label: "Munkaruha" },
  { src: "/images/Termekek_Molino.jpg", label: "Molino" },
  { src: "/images/Termekek_Nevjegykartya.jpg", label: "Névjegykártya" },
  { src: "/images/Termekek_Plakat1.jpg", label: "Plakát" },
  { src: "/images/Termekek_tabla.jpg", label: "Tábla" },
];

// bleed: on wide screens the row runs out to the window's right edge. The page must clip
// horizontal overflow around it (overflow-x-clip), or 100vw would add a scrollbar.
export default function MorePrintsScroller({ bleed = false }: { bleed?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);

  const scrollBy = (direction: 1 | -1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-charcoal-dark sm:text-[2rem]">
            Mit nyomtatunk még?
          </h2>
          <p className="mt-1 text-muted">Plakáttól a névjegykártyáig - kérdezz minket bátran.</p>
        </div>
        <div className="hidden flex-none gap-2 sm:flex">
          <ArrowButton label="Előző termékek" onClick={() => scrollBy(-1)} flip />
          <ArrowButton label="További termékek" onClick={() => scrollBy(1)} />
        </div>
      </div>
      <div
        ref={scroller}
        className={`-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-5 pt-1 [scrollbar-width:none] sm:-mx-1 sm:scroll-px-1 sm:gap-3.5 sm:px-1 2xl:gap-5 [&::-webkit-scrollbar]:hidden ${
          bleed ? "xl:mr-[calc(50%-50vw)]" : ""
        }`}
      >
        {PRINTS.map((item) => (
          <Link
            key={item.label}
            href="/products"
            className={`w-[150px] flex-none snap-start overflow-hidden rounded-[22px] bg-white transition-shadow hover:shadow-[0_8px_28px_rgb(16_24_40/0.09)] sm:w-[190px] 2xl:w-[240px] 2xl:rounded-[26px] ${CARD_SHADOW}`}
          >
            <div className="relative aspect-square">
              <Image src={item.src} alt="" fill sizes="(min-width: 1536px) 240px, 190px" className="object-cover" />
            </div>
            <span className="block px-3.5 pb-3.5 pt-3 text-sm font-bold text-charcoal-dark">
              {item.label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ArrowButton({
  label,
  onClick,
  flip = false,
}: {
  label: string;
  onClick: () => void;
  flip?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`grid h-11 w-11 place-items-center rounded-full bg-white text-charcoal-dark transition-colors hover:bg-brand-blue hover:text-white ${CARD_SHADOW}`}
    >
      <svg viewBox="0 0 24 24" className={`h-5 w-5 ${flip ? "rotate-180" : ""}`} aria-hidden="true">
        <path
          d="M9 6l6 6-6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
