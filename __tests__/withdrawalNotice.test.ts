import { describe, expect, it } from "vitest";
import { withdrawalNotice } from "@/lib/shop/legalPages";
import { isCustomItem } from "@/lib/cart/cartStore";

const BLANK = "14 napon belül";
const CUSTOM = "nem vonatkozik az indokolás nélküli elállás";
const WARRANTY = "szavatossági jogok";

describe("withdrawalNotice", () => {
  it("mentions only the 14-day withdrawal for blank products", () => {
    const text = withdrawalNotice({ custom: false, blank: true });
    expect(text).toContain(BLANK);
    expect(text).not.toContain(CUSTOM);
    expect(text).toContain(WARRANTY);
  });

  it("mentions only the exemption for custom products", () => {
    const text = withdrawalNotice({ custom: true, blank: false });
    expect(text).toContain(CUSTOM);
    expect(text).not.toContain(BLANK);
  });

  it("describes both cases for a mixed order or when nothing is known", () => {
    for (const scope of [
      { custom: true, blank: true },
      { custom: false, blank: false },
    ]) {
      const text = withdrawalNotice(scope);
      expect(text).toContain(BLANK);
      expect(text).toContain(CUSTOM);
    }
  });
});

describe("isCustomItem", () => {
  it("treats designed or print-fee lines as custom, the rest as blank", () => {
    expect(isCustomItem({ designId: "d1" })).toBe(true);
    expect(isCustomItem({ printFee: 1500 })).toBe(true);
    expect(isCustomItem({})).toBe(false);
    expect(isCustomItem({ printFee: 0 })).toBe(false);
  });
});
