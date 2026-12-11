import { describe, expect, it } from "vitest";
import { withClipart } from "@/lib/designer/clipartLink";

describe("withClipart", () => {
  it("adds the motif to a designer link that already has a product", () => {
    expect(withClipart("/designer?code=129&colorCode=01", "abc")).toBe(
      "/designer?code=129&colorCode=01&clipart=abc",
    );
  });

  it("starts the query on a bare link", () => {
    expect(withClipart("/designer", "abc")).toBe("/designer?clipart=abc");
  });

  it("leaves the link alone without a motif", () => {
    expect(withClipart("/designer?slug=bogre", null)).toBe("/designer?slug=bogre");
  });
});
