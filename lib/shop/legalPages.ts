// The shop's legal documents: one route each, linked from the footer, the checkout, the order
// form and the e-mails. Keep the hrefs here so every link points at the same page.

export interface LegalPageInfo {
  href: string;
  title: string;
  description: string;
}

export const LEGAL_PAGES = {
  terms: {
    href: "/terms",
    title: "Általános Szerződési Feltételek",
    description: "A Varázskép webáruház Általános Szerződési Feltételei (ÁSZF).",
  },
  privacy: {
    href: "/privacy",
    title: "Adatkezelési tájékoztató",
    description: "Hogyan kezeli a Varázskép a vásárlók személyes adatait.",
  },
  cookies: {
    href: "/cookies",
    title: "Süti tájékoztató",
    description: "A Varázskép webáruház által használt sütik és böngészőben tárolt adatok.",
  },
  impressum: {
    href: "/impressum",
    title: "Impresszum",
    description: "A Varázskép webáruház üzemeltetőjének adatai.",
  },
} satisfies Record<string, LegalPageInfo>;

// Footer order.
export const LEGAL_FOOTER_LINKS: LegalPageInfo[] = [
  { ...LEGAL_PAGES.terms, title: "ÁSZF" },
  LEGAL_PAGES.privacy,
  LEGAL_PAGES.cookies,
  LEGAL_PAGES.impressum,
];

// The withdrawal notice the law wants before ordering (45/2014. (II. 26.) Korm. rendelet).
// Products ordered blank carry the 14-day no-reason withdrawal; products printed to the
// customer's design are exempt (29. § (1) c)). Shown on the product pages, at checkout and in
// the confirmation e-mail, each time for the kinds of product actually in question.
export interface WithdrawalScope {
  custom: boolean; // the order has (or may have) products with the customer's design
  blank: boolean; // the order has (or may have) products ordered without a design
}

export function withdrawalNotice({ custom, blank }: WithdrawalScope): string {
  // Nothing known (e.g. an empty cart): describe both cases.
  const both = custom === blank;
  const parts: string[] = [];
  if (blank || both)
    parts.push(
      "A minta nélkül rendelt termékeknél az átvételtől számított 14 napon belül indokolás nélkül el lehet állni a vásárlástól."
    );
  if (custom || both)
    parts.push(
      "Az egyedi mintával rendelt termékek a megadott minta alapján, egyedileg készülnek, ezért ezekre nem vonatkozik az indokolás nélküli elállás."
    );
  parts.push("Hibás teljesítés esetén a szavatossági jogok minden terméknél érvényesíthetők.");
  return parts.join(" ");
}
