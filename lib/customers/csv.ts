// CSV export of the customer list. Written for Hungarian Excel: semicolon separator (the
// comma is the decimal mark there), CRLF line ends and a UTF-8 BOM so accents survive.

import type { CustomerSummary } from "@/lib/customers/aggregate";

const HEADER = [
  "Név",
  "Email",
  "Cég",
  "Számlázási név",
  "Vásárlások",
  "Összes költés (Ft)",
  "Átlagos kosárérték (Ft)",
  "Első vásárlás",
  "Utolsó vásárlás",
  "Megrendelő lapos rendelések",
  "Legtöbbet vásárolt termékek",
];

/** Quotes a cell and defuses spreadsheet formulas (a name starting with "=" etc.). */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

// YYYY-MM-DD in Budapest time (en-CA formats dates that way), not the server's UTC day.
function isoDate(date: Date | null): string | null {
  return date ? date.toLocaleDateString("en-CA", { timeZone: "Europe/Budapest" }) : null;
}

export function customersToCsv(customers: CustomerSummary[]): string {
  const rows = customers.map((c) => [
    c.name,
    c.email,
    c.isCompany ? "igen" : "nem",
    c.companyName,
    c.purchaseCount,
    c.totalSpentHuf,
    c.averageOrderHuf,
    isoDate(c.firstPurchaseAt),
    isoDate(c.lastPurchaseAt),
    c.requestCount,
    c.topProducts.map((p) => `${p.productName} (${p.quantity} db)`).join(", "),
  ]);
  const lines = [HEADER, ...rows].map((row) => row.map(csvCell).join(";"));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
