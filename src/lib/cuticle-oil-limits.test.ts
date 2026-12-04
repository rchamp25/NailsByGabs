import { describe, expect, it } from "vitest";
import { isValidOrderUrl, isValidSalePercent, salePrice } from "./cuticle-oil-limits";

describe("isValidOrderUrl", () => {
  it("accepts https links", () => {
    expect(isValidOrderUrl("https://example.com/order")).toBe(true);
  });

  it("rejects http, javascript: and garbage", () => {
    expect(isValidOrderUrl("http://example.com")).toBe(false);
    expect(isValidOrderUrl("javascript:alert(1)")).toBe(false);
    expect(isValidOrderUrl("not a url")).toBe(false);
    expect(isValidOrderUrl("")).toBe(false);
  });

  it("rejects links over 500 characters and accepts exactly 500", () => {
    const prefix = "https://example.com/";
    expect(isValidOrderUrl(prefix + "a".repeat(500 - prefix.length))).toBe(true);
    expect(isValidOrderUrl(prefix + "a".repeat(501 - prefix.length))).toBe(false);
  });
});

describe("isValidSalePercent", () => {
  it("accepts the range ends", () => {
    expect(isValidSalePercent(1)).toBe(true);
    expect(isValidSalePercent(90)).toBe(true);
  });

  it("rejects out-of-range, fractional and NaN values", () => {
    expect(isValidSalePercent(0)).toBe(false);
    expect(isValidSalePercent(91)).toBe(false);
    expect(isValidSalePercent(2.5)).toBe(false);
    expect(isValidSalePercent(Number.NaN)).toBe(false);
  });
});

describe("salePrice", () => {
  it("discounts a dollar price", () => {
    expect(salePrice("$12", 25)).toBe("$9.00");
  });

  it("discounts a bare decimal price and rounds to cents", () => {
    expect(salePrice("12.50", 25)).toBe("$9.38");
  });

  it("returns null when there is not exactly one number", () => {
    expect(salePrice("$1,200", 25)).toBeNull();
    expect(salePrice("Ask me", 25)).toBeNull();
  });

  it("reads a leading decimal point as cents, not dollars", () => {
    expect(salePrice("$.99", 25)).toBe("$0.74");
    expect(salePrice(".99", 25)).toBe("$0.74");
    expect(salePrice("$0.50", 25)).toBe("$0.38");
    expect(salePrice("$12 each", 25)).toBe("$9.00");
    expect(salePrice("1.2.3", 25)).toBeNull();
  });

  it("returns null for a zero price", () => {
    expect(salePrice("$0", 25)).toBeNull();
  });
});
