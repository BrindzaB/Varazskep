import { describe, it, expect } from "vitest";
import { csvCell, customersToCsv } from "@/lib/customers/csv";
import type { CustomerSummary } from "@/lib/customers/aggregate";

const anna: CustomerSummary = {
  key: "0123456789abcdef",
  email: "anna@example.com",
  name: "Kiss Anna",
  isCompany: true,
  companyName: "Példa; Kft.",
  purchaseCount: 2,
  totalSpentHuf: 15980,
  averageOrderHuf: 7990,
  firstPurchaseAt: new Date("2026-03-01T10:00:00Z"),
  lastPurchaseAt: new Date("2026-11-20T10:00:00Z"),
  lastActivityAt: new Date("2026-11-20T10:00:00Z"),
  requestCount: 0,
  orderIds: ["a", "b"],
  topProducts: [
    { productName: "Póló", quantity: 3 },
    { productName: "Bögre", quantity: 1 },
  ],
};

describe("csvCell", () => {
  it("leaves plain values alone and empties null", () => {
    expect(csvCell("Kiss Anna")).toBe("Kiss Anna");
    expect(csvCell(42)).toBe("42");
    expect(csvCell(null)).toBe("");
  });

  it("quotes separators, quotes and line breaks", () => {
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
  });

  it("defuses spreadsheet formulas in text", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+36 30 123")).toBe("'+36 30 123");
    expect(csvCell("@x")).toBe("'@x");
  });
});

describe("customersToCsv", () => {
  const csv = customersToCsv([anna]);
  const lines = csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");

  it("starts with a UTF-8 BOM for Excel and ends lines with CRLF", () => {
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("writes a header and one semicolon-separated row per customer", () => {
    expect(lines).toHaveLength(2);
    expect(lines[0].split(";")[0]).toBe("Név");
    expect(lines[1]).toBe(
      'Kiss Anna;anna@example.com;igen;"Példa; Kft.";2;15980;7990;2026-03-01;2026-11-20;0;Póló (3 db), Bögre (1 db)',
    );
  });

  it("has only a header when there are no customers", () => {
    expect(customersToCsv([]).trimEnd().split("\r\n")).toHaveLength(1);
  });
});
