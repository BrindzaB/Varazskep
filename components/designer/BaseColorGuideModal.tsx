"use client";

import { useEffect, useRef } from "react";

// Explains the Világos / Sötét termékre switch: many motifs come in two versions, and the
// one that matches the product's colour must be chosen, or the print all but disappears.
// Opens by itself the first time the switch appears and from the ⓘ beside it (see
// StageSwitches in designerShared.tsx). A centred window on larger screens, a sheet from
// the bottom on phones.

interface Sample {
  darkShirt: boolean;
  // The motif version shown: true = the Sötét termékre one (light ink).
  darkVariant: boolean;
  right: boolean;
  caption: string;
}

const GROUPS: { title: string; samples: Sample[] }[] = [
  {
    title: "Fekete pólón",
    samples: [
      {
        darkShirt: true,
        darkVariant: false,
        right: false,
        caption: "„Világos termékre” állítva: a minta beleolvad",
      },
      {
        darkShirt: true,
        darkVariant: true,
        right: true,
        caption: "„Sötét termékre” állítva: jól látszik",
      },
    ],
  },
  {
    title: "Fehér pólón",
    samples: [
      {
        darkShirt: false,
        darkVariant: true,
        right: false,
        caption: "„Sötét termékre” állítva: alig látszik",
      },
      {
        darkShirt: false,
        darkVariant: false,
        right: true,
        caption: "„Világos termékre” állítva: jól látszik",
      },
    ],
  },
];

export default function BaseColorGuideModal({ onClose }: { onClose: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    okRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgb(29_33_36/0.55)] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="base-guide-title"
        aria-describedby="base-guide-text"
        onClick={(e) => e.stopPropagation()}
        className="grid max-h-[92dvh] w-full gap-4 overflow-y-auto rounded-t-[28px] bg-white px-5 pb-6 pt-2.5 shadow-[0_24px_64px_rgb(16_24_40/0.3)] sm:max-w-[680px] sm:gap-[18px] sm:rounded-[28px] sm:p-7"
      >
        {/* The sheet's grab bar on phones. */}
        <span aria-hidden="true" className="mx-auto h-[5px] w-10 rounded-full bg-border-light sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <h2
            id="base-guide-title"
            className="text-xl font-extrabold leading-tight tracking-[-0.01em] text-charcoal-dark sm:text-[22px]"
          >
            Világos vagy sötét termékre tervezel?
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="-mr-1.5 -mt-1.5 grid h-11 w-11 flex-none place-items-center rounded-full bg-surface text-muted transition-colors hover:text-charcoal-dark sm:-mr-2 sm:-mt-2"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p id="base-guide-text" className="-mt-1 text-sm leading-relaxed text-charcoal sm:text-[15px]">
          Legtöbb mintánknak két változata van: egy a világos, és egy másik a sötét
          termékekhez. Ha a minta színe túl közel van a termék színéhez, nyomtatva szinte
          eltűnik.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
          {GROUPS.map((group) => (
            <div key={group.title} className="grid content-start gap-2">
              <span className="text-[13px] font-bold text-charcoal-dark">{group.title}</span>
              <div className="grid grid-cols-2 gap-3">
                {group.samples.map((sample) => (
                  <figure key={sample.caption} className="grid content-start gap-1.5 sm:gap-2">
                    <ShirtSample darkShirt={sample.darkShirt} darkVariant={sample.darkVariant} />
                    <figcaption className="grid justify-items-start gap-1">
                      <Verdict right={sample.right} />
                      <span className="text-xs leading-snug text-muted">{sample.caption}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="rounded-2xl bg-surface px-4 py-3 text-[13px] leading-relaxed text-charcoal-dark sm:text-sm">
          Állítsd a kapcsolót a termék színéhez: fehér vagy világos terméknél{" "}
          <b>Világos termékre</b>, fekete vagy sötét terméknél <b>Sötét termékre</b>. Amit a
          vásznon látsz, az kerül nyomtatásra.
        </p>

        {/* Kept in view at the bottom when the sheet has to scroll on a short phone. */}
        <div className="sticky -bottom-6 -mx-5 -mb-6 flex justify-end bg-white px-5 pb-6 pt-1 sm:static sm:m-0 sm:p-0">
          <button
            ref={okRef}
            type="button"
            onClick={onClose}
            className="h-12 w-full rounded-full bg-brand-blue px-7 text-[15px] font-bold text-white transition-[filter] hover:brightness-95 sm:w-auto"
          >
            Értem
          </button>
        </div>
      </div>
    </div>
  );
}

function Verdict({ right }: { right: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full py-0.5 pl-1.5 pr-2.5 text-xs font-bold ${
        right ? "bg-[#e3f6ee] text-[#0a7048]" : "bg-[#fbeaea] text-[#b42828]"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden="true">
        {right ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        )}
      </svg>
      {right ? "Helyes" : "Helytelen"}
    </span>
  );
}

// A drawn T-shirt with a sample motif — no stored artwork, so it never goes missing. The
// light-product version of a motif has dark ink, the dark-product version light ink.
function ShirtSample({ darkShirt, darkVariant }: { darkShirt: boolean; darkVariant: boolean }) {
  const fabric = darkShirt ? "#24282c" : "#ffffff";
  const seam = darkShirt ? "#24282c" : "#d5dae0";
  const ink = darkVariant ? "#ffffff" : "#2a2e33";
  const sun = darkVariant ? "#fcb900" : "#0fa0e4";
  return (
    <span className="grid aspect-square w-full max-w-[112px] place-items-center sm:max-w-[150px] rounded-2xl bg-surface">
      <svg viewBox="0 0 200 200" className="h-[92%] w-[92%]" aria-hidden="true">
        <path
          d="M62 22 L84 13 Q100 26 116 13 L138 22 L178 52 L161 80 L146 71 L146 186 L54 186 L54 71 L39 80 L22 52 Z"
          fill={fabric}
          stroke={seam}
          strokeWidth="1.2"
        />
        <circle cx="100" cy="86" r="19" fill="none" stroke={ink} strokeWidth="3" />
        <path d="M85 96 L95 82 L101 90 L108 80 L117 96 Z" fill={ink} />
        <circle cx="107" cy="76" r="3.4" fill={sun} />
        <text
          x="100"
          y="128"
          textAnchor="middle"
          fontFamily="inherit"
          fontSize="12"
          fontWeight="800"
          letterSpacing="2"
          fill={ink}
        >
          KALAND
        </text>
      </svg>
    </span>
  );
}
