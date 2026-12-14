import { describe, it, expect } from "vitest";
import { designerEditHref } from "@/lib/cart/editLink";

describe("designerEditHref", () => {
  it("reopens a Malfini line on its SKU with the design", () => {
    expect(
      designerEditHref({
        source: "malfini",
        designId: "cm123",
        productCode: "129",
        productSizeCode: "1290012",
        colorName: "fehér",
        sizeName: "M",
      })
    ).toBe("/designer?code=129&sku=1290012&design=cm123");
  });

  it("reopens a local line on its colour and size, encoded", () => {
    expect(
      designerEditHref({
        source: "local",
        designId: "cm456",
        productSlug: "basic-mug",
        colorName: "Fehér",
        sizeName: "330 ml",
      })
    ).toBe("/designer?slug=basic-mug&color=Feh%C3%A9r&size=330+ml&design=cm456");
  });

  it("has no link for a line without a design or product", () => {
    expect(
      designerEditHref({ source: "local", productSlug: "x", colorName: "a", sizeName: "b" })
    ).toBeNull();
    expect(
      designerEditHref({ source: "malfini", designId: "cm1", colorName: "a", sizeName: "b" })
    ).toBeNull();
  });
});
