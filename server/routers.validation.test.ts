import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { productUpdatePayload } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(role: "user" | "admin" = "user"): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "local_test-user",
    email: "customer@example.com",
    name: "Test Customer",
    passwordHash: "not-used-by-input-validation-tests",
    avatarUrl: null,
    loginMethod: "local",
    role,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("catalog validation", () => {
  it("rejects rating and pagination bounds before querying the catalog", async () => {
    const caller = appRouter.createCaller(createContext());

    await expect(caller.catalog.list({ minRating: 5.1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.catalog.list({ page: 0 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.catalog.list({ minPriceCents: -1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("cart and checkout validation", () => {
  it("enforces supported cart quantities before altering a cart", async () => {
    const caller = appRouter.createCaller(createContext());

    await expect(caller.cart.add({ productId: 1, quantity: 0 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.cart.setQuantity({ productId: 1, quantity: 101 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects incomplete shipping addresses before order creation", async () => {
    const caller = appRouter.createCaller(createContext());

    await expect(
      caller.checkout.placeOrder({
        deliveryMethod: "standard",
        address: {
          label: "Home",
          recipientName: "A",
          phone: "123",
          addressLine1: "Road",
          city: "D",
        },
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("administrator boundary and product lifecycle inputs", () => {
  it("denies an ordinary customer access to the administration dashboard", async () => {
    const caller = appRouter.createCaller(createContext("user"));

    await expect(caller.admin.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects an invalid product create request before attempting persistence", async () => {
    const caller = appRouter.createCaller(createContext("admin"));

    await expect(
      caller.admin.products.create({
        categoryId: 0,
        sku: "X",
        slug: "Invalid Slug",
        name: "",
        priceCents: -5,
        stockQuantity: -1,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("keeps omitted product properties unchanged during a partial update and clears explicitly blank optional copy", () => {
    expect(productUpdatePayload({ name: "Revised title", shortDescription: "" })).toEqual({
      name: "Revised title",
      shortDescription: null,
    });
  });
});
