export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

const allowedTransitions: Record<OrderStatusValue, OrderStatusValue[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function canTransitionOrder(from: OrderStatusValue, to: OrderStatusValue): boolean {
  return from === to || allowedTransitions[from].includes(to);
}

export function calculateCheckoutTotals(subtotalCents: number, deliveryMethod: "standard" | "express") {
  if (!Number.isInteger(subtotalCents) || subtotalCents < 0) throw new Error("Subtotal must be a non-negative integer amount");
  const shippingCents = deliveryMethod === "express" ? 12000 : 6000;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents, paymentMethod: "cash_on_delivery" as const };
}

export function calculateCartSubtotal(lines: Array<{ priceCents: number; quantity: number }>) {
  return lines.reduce((subtotal, line) => {
    if (!Number.isInteger(line.priceCents) || line.priceCents < 0) throw new Error("Line price must be a non-negative integer amount");
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new Error("Line quantity must be a positive integer");
    return subtotal + line.priceCents * line.quantity;
  }, 0);
}

export function canPublishCustomerReview(hasDeliveredPurchase: boolean, hasExistingReview: boolean) {
  return hasDeliveredPurchase && !hasExistingReview;
}

export function normalizeCatalogSearchTerm(query: string) {
  return `%${query.trim().toLowerCase()}%`;
}
