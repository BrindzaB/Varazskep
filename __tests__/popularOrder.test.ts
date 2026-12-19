import { describe, expect, it } from "vitest";
import { orderByPopular, popularMalfiniCodes } from "@/lib/shop/popular";

describe("popularMalfiniCodes", () => {
  it("keeps only Malfini codes, in list order", () => {
    expect(
      popularMalfiniCodes(["malfini:129", "local:abc", "malfini:P41", "bad"])
    ).toEqual(["129", "P41"]);
  });
});

describe("orderByPopular", () => {
  const key = (s: string) => s;

  it("puts listed items first in list order, then the rest in original order", () => {
    expect(
      orderByPopular(
        ["local:mug", "malfini:129", "local:pillow", "malfini:P41", "local:case"],
        key,
        ["malfini:P41", "local:pillow", "malfini:129"]
      )
    ).toEqual(["malfini:P41", "local:pillow", "malfini:129", "local:mug", "local:case"]);
  });

  it("ignores list entries with no matching item", () => {
    expect(orderByPopular(["local:mug"], key, ["malfini:912", "local:mug"])).toEqual([
      "local:mug",
    ]);
  });

  it("keeps the original order when the list is empty", () => {
    expect(orderByPopular(["b", "a"], key, [])).toEqual(["b", "a"]);
  });
});
