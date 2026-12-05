import Link from "next/link";

// The blue title band of the shop's flow pages (Kosár, Pénztár), in the products page's
// language. The page's cards start on the band's lower edge and overlap it (BAND_OVERLAP).

export interface BandStep {
  label: string;
  href?: string;
}

interface PageBandProps {
  title: string;
  subtitle?: string;
  // Order flow steps; `current` is the index of this page's step.
  steps?: BandStep[];
  current?: number;
}

// Put on the content right under the band, so its cards rise onto the band.
export const BAND_OVERLAP = "relative -mt-10";

export default function PageBand({ title, subtitle, steps, current = 0 }: PageBandProps) {
  return (
    <div className="bg-brand-blue px-4 pb-[72px] pt-7 text-white">
      <div className="mx-auto max-w-layout">
        {steps && (
          <ol aria-label="Rendelés lépései" className="mb-4 flex flex-wrap items-center gap-1.5 text-[13px]">
            {steps.map((step, i) => {
              const done = i < current;
              const active = i === current;
              const body = (
                <>
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${
                      active ? "bg-white text-brand-blue" : "bg-white/20 text-white"
                    }`}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  {step.label}
                </>
              );
              return (
                <li key={step.label} className="flex items-center gap-1.5">
                  {step.href && !active ? (
                    <Link
                      href={step.href}
                      className="flex items-center gap-1.5 text-white/80 transition-colors hover:text-white"
                    >
                      {body}
                    </Link>
                  ) : (
                    <span
                      aria-current={active ? "step" : undefined}
                      className={`flex items-center gap-1.5 ${active ? "font-semibold text-white" : "text-white/80"}`}
                    >
                      {body}
                    </span>
                  )}
                  {i < steps.length - 1 && (
                    <span aria-hidden="true" className="px-0.5 text-white/60">
                      ›
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        <h1 className="text-[2rem] font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 text-white/85">{subtitle}</p>}
      </div>
    </div>
  );
}

export const ORDER_STEPS: BandStep[] = [
  { label: "Kosár", href: "/cart" },
  { label: "Adatok" },
  { label: "Fizetés" },
];
