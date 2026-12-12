import type { ReactNode } from "react";
import PageBand, { BAND_OVERLAP } from "@/components/shop/PageBand";
import { CARD_SHADOW } from "@/components/shop/productCardStyles";

interface LegalPageProps {
  title: string;
  // e.g. "Hatályos: 2027. január 1." – shown under the title once the final text is in.
  subtitle?: string;
  // The document's text. Until the final version arrives the page shows a short notice.
  children?: ReactNode;
}

// Shared frame of the legal pages (ÁSZF, adatkezelés, sütik, impresszum): the blue band and
// one white reading card. Headings, paragraphs and lists inside get the document styling.
export default function LegalPage({ title, subtitle, children }: LegalPageProps) {
  return (
    <>
      <PageBand title={title} subtitle={subtitle} />
      <div className={`${BAND_OVERLAP} px-4 pb-16`}>
        <article
          className={`mx-auto max-w-3xl rounded-3xl bg-white p-6 sm:p-10 ${CARD_SHADOW} text-[15px] leading-relaxed text-charcoal [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-charcoal-dark [&_h2:first-child]:mt-0 [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:font-bold [&_h3]:text-charcoal-dark [&_li]:mb-1 [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6`}
        >
          {children ?? (
            <p className="text-muted">
              A dokumentum véglegesítése folyamatban van, hamarosan itt olvasható. Kérdés esetén
              keressen minket elérhetőségeinken.
            </p>
          )}
        </article>
      </div>
    </>
  );
}
