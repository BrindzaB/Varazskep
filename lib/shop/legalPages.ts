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

// Every product is printed to the customer's own design, so the 14-day no-reason withdrawal
// does not apply (45/2014. (II. 26.) Korm. rendelet 29. § (1) c)). The law wants the customer
// told before ordering: shown on the product pages, at checkout and in the confirmation e-mail.
export const CUSTOM_PRODUCT_NOTICE =
  "Minden termék egyedileg, a megadott minta alapján készül, ezért indokolás nélküli elállásra nincs lehetőség. Hibás teljesítés esetén a szavatossági jogok változatlanul megilletik.";
