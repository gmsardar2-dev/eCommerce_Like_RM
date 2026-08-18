import { describe, expect, it } from "vitest";
import { calculateCartSubtotal, calculateCheckoutTotals, canPublishCustomerReview, canTransitionOrder, normalizeCatalogSearchTerm } from "./commerceRules";

describe("checkout rules", () => {
  it("prices standard cash-on-delivery checkout from integer cents", () => {
    expect(calculateCheckoutTotals(45000, "standard")).toEqual({
      subtotalCents: 45000,
      shippingCents: 6000,
      totalCents: 51000,
      paymentMethod: "cash_on_delivery",
    });
  });

  it("uses the express delivery amount and rejects invalid money amounts", () => {
    expect(calculateCheckoutTotals(45000, "express").totalCents).toBe(57000);
    expect(() => calculateCheckoutTotals(-1, "standard")).toThrow("non-negative integer");
    expect(() => calculateCheckoutTotals(1.5, "standard")).toThrow("non-negative integer");
  });
});

describe("cart totals", () => {
  it("calculates the cart subtotal from integer item prices and quantities", () => {
    expect(calculateCartSubtotal([{ priceCents: 9500, quantity: 2 }, { priceCents: 6800, quantity: 1 }])).toBe(25800);
  });

  it("rejects malformed monetary values and quantities", () => {
    expect(() => calculateCartSubtotal([{ priceCents: -1, quantity: 1 }])).toThrow("Line price");
    expect(() => calculateCartSubtotal([{ priceCents: 100, quantity: 0 }])).toThrow("Line quantity");
  });
});

describe("order lifecycle", () => {
  it("allows only the defined fulfilment progression", () => {
    expect(canTransitionOrder("pending", "confirmed")).toBe(true);
    expect(canTransitionOrder("processing", "shipped")).toBe(true);
    expect(canTransitionOrder("shipped", "delivered")).toBe(true);
    expect(canTransitionOrder("pending", "delivered")).toBe(false);
    expect(canTransitionOrder("delivered", "cancelled")).toBe(false);
  });
});

describe("review eligibility", () => {
  it("accepts one review only from a verified delivered purchase", () => {
    expect(canPublishCustomerReview(true, false)).toBe(true);
    expect(canPublishCustomerReview(false, false)).toBe(false);
    expect(canPublishCustomerReview(true, true)).toBe(false);
  });
});

describe("catalog search normalization", () => {
  it("normalizes surrounding whitespace and casing for case-insensitive title, brand, and SKU search", () => {
    expect(normalizeCatalogSearchTerm("  Notebook  ")).toBe("%notebook%");
  });
});
