// Shared SEO helpers: the site's absolute URL, plain-text meta descriptions, and the
// schema.org (JSON-LD) objects the shop pages embed for Google.

import {
  STORE_ADDRESS,
  STORE_ADDRESS_NOTE,
  STORE_NAME,
} from "@/lib/shop/storeInfo";

export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
export const SITE_NAME = "Varázskép";

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

// Meta descriptions are plain text, and Google cuts them at ~155–160 characters.
export function metaDescription(text: string | null | undefined, max = 160): string | undefined {
  if (!text) return undefined;
  const plain = text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return undefined;
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–-]+$/, "")}…`;
}

// ---------------------------------------------------------------------------
// JSON-LD builders (https://schema.org, Google's structured-data guidelines)
// ---------------------------------------------------------------------------

type JsonLdObject = Record<string, unknown>;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export interface ProductJsonLdInput {
  name: string;
  path: string;
  description?: string;
  images: string[];
  sku?: string;
  brand?: string;
  category?: string;
  // Gross HUF prices of the purchasable SKUs (the prices the page shows).
  prices: number[];
  inStock: boolean;
}

export function productJsonLd(input: ProductJsonLdInput): JsonLdObject {
  const url = absoluteUrl(input.path);
  const prices = input.prices.filter((p) => p > 0);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const availability = input.inStock
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";
  const seller = { "@type": "Organization", name: SITE_NAME };

  // One price → a plain Offer; a price range (sizes priced differently) → AggregateOffer.
  const offers =
    prices.length === 0
      ? undefined
      : low === high
        ? {
            "@type": "Offer",
            url,
            price: low,
            priceCurrency: "HUF",
            availability,
            itemCondition: "https://schema.org/NewCondition",
            seller,
          }
        : {
            "@type": "AggregateOffer",
            url,
            lowPrice: low,
            highPrice: high,
            offerCount: prices.length,
            priceCurrency: "HUF",
            availability,
            seller,
          };

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    url,
    ...(input.description && { description: input.description }),
    ...(input.images.length > 0 && { image: input.images.map(absoluteUrl) }),
    ...(input.sku && { sku: input.sku }),
    ...(input.brand && { brand: { "@type": "Brand", name: input.brand } }),
    ...(input.category && { category: input.category }),
    ...(offers && { offers }),
  };
}

// "2400 Dunaújváros, Dózsa György út 4/c" → postal code, city, street.
function postalAddress(): JsonLdObject {
  const match = STORE_ADDRESS.match(/^(\d{4})\s+([^,]+),\s*(.+)$/);
  return {
    "@type": "PostalAddress",
    addressCountry: "HU",
    ...(match
      ? {
          postalCode: match[1],
          addressLocality: match[2],
          streetAddress: `${match[3]} (${STORE_ADDRESS_NOTE})`,
        }
      : { streetAddress: STORE_ADDRESS }),
  };
}

// The physical shop. Keep in step with STORE_HOURS in lib/shop/storeInfo.ts.
export function storeJsonLd(): JsonLdObject {
  const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday"];
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": `${SITE_URL}/#store`,
    name: SITE_NAME,
    legalName: STORE_NAME,
    url: SITE_URL,
    logo: absoluteUrl("/Fekvo-logo.svg"),
    image: absoluteUrl("/opengraph-image.png"),
    address: postalAddress(),
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: weekdays, opens: "08:00", closes: "12:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: weekdays, opens: "13:00", closes: "18:00" },
    ],
  };
}

export function websiteJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "hu-HU",
    publisher: { "@id": `${SITE_URL}/#store` },
  };
}

// A category landing page: the page itself, with its product list as an ItemList.
export function collectionPageJsonLd(input: {
  name: string;
  path: string;
  description: string;
  items: { name: string; path: string }[];
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    url: absoluteUrl(input.path),
    description: input.description,
    inLanguage: "hu-HU",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.items.length,
      itemListElement: input.items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        url: absoluteUrl(item.path),
      })),
    },
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
