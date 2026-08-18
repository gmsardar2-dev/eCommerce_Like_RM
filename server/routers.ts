import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import * as db from "./db";
import { createLocalSession, hashPassword, publicUser, verifyPassword } from "./auth";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { storagePut } from "./storage";
import { canPublishCustomerReview, canTransitionOrder, ORDER_STATUSES } from "./commerceRules";

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(128);
const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens").max(220);
const paginationSchema = z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(48).default(12) });
const orderStatusSchema = z.enum(ORDER_STATUSES);
const addressSchema = z.object({
  label: z.string().trim().min(1).max(80),
  recipientName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(6).max(40),
  addressLine1: z.string().trim().min(5).max(255),
  addressLine2: z.string().trim().max(255).nullish(),
  city: z.string().trim().min(2).max(120),
  region: z.string().trim().max(120).nullish(),
  postalCode: z.string().trim().max(40).nullish(),
  country: z.string().trim().min(2).max(100).default("Bangladesh"),
  isDefault: z.boolean().optional(),
});
const productCreateSchema = z.object({
  categoryId: z.number().int().positive(),
  sku: z.string().trim().min(2).max(96),
  slug: slugSchema,
  name: z.string().trim().min(2).max(240),
  shortDescription: z.string().trim().max(500).nullish(),
  description: z.string().trim().max(15000).nullish(),
  brand: z.string().trim().max(160).nullish(),
  priceCents: z.number().int().min(0),
  compareAtPriceCents: z.number().int().min(0).nullish(),
  stockQuantity: z.number().int().min(0).max(1000000),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
});
const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(180),
  description: z.string().trim().max(3000).nullish(),
  imageUrl: z.string().url().max(2048).nullish(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true),
});

function toAddressInput(input: z.infer<typeof addressSchema>) {
  return {
    ...input,
    addressLine2: input.addressLine2 || null,
    region: input.region || null,
    postalCode: input.postalCode || null,
  };
}

function productPayload(input: z.infer<typeof productCreateSchema>) {
  return {
    ...input,
    shortDescription: input.shortDescription || null,
    description: input.description || null,
    brand: input.brand || null,
    compareAtPriceCents: input.compareAtPriceCents ?? null,
  };
}

export function productUpdatePayload(input: Partial<z.infer<typeof productCreateSchema>>) {
  const update: Record<string, unknown> = {};
  const copy = ["categoryId", "sku", "slug", "name", "priceCents", "stockQuantity", "isActive", "isFeatured"] as const;
  for (const key of copy) if (input[key] !== undefined) update[key] = input[key];
  if (input.shortDescription !== undefined) update.shortDescription = input.shortDescription || null;
  if (input.description !== undefined) update.description = input.description || null;
  if (input.brand !== undefined) update.brand = input.brand || null;
  if (input.compareAtPriceCents !== undefined) update.compareAtPriceCents = input.compareAtPriceCents ?? null;
  return update;
}

function parseImageDataUrl(dataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "Upload a valid JPG, PNG, WEBP, or GIF image" });
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length === 0 || bytes.length > 5 * 1024 * 1024) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Each image must be between 1 byte and 5 MB" });
  }
  const extension = match[1].split("/")[1] === "jpeg" ? "jpg" : match[1].split("/")[1];
  return { contentType: match[1], extension, bytes };
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => (ctx.user ? publicUser(ctx.user) : null)),
    register: publicProcedure
      .input(z.object({ name: z.string().trim().min(2).max(160), email: emailSchema, password: passwordSchema }))
      .mutation(async ({ ctx, input }) => {
        const existing = await db.getUserByEmail(input.email);
        if (existing) throw new TRPCError({ code: "CONFLICT", message: "An account already uses this email address" });
        const user = await db.createLocalUser({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password) });
        await createLocalSession(ctx.req, ctx.res, user);
        return publicUser(user);
      }),
    login: publicProcedure
      .input(z.object({ email: emailSchema, password: z.string().min(1).max(128) }))
      .mutation(async ({ ctx, input }) => {
        const user = await db.getUserByEmail(input.email);
        if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Incorrect email address or password" });
        }
        if (!user.isActive) throw new TRPCError({ code: "FORBIDDEN", message: "This account has been deactivated" });
        await db.upsertUser({ openId: user.openId, lastSignedIn: new Date() });
        await createLocalSession(ctx.req, ctx.res, user);
        return publicUser(user);
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    updateProfile: protectedProcedure
      .input(z.object({ name: z.string().trim().min(2).max(160), email: emailSchema }))
      .mutation(async ({ ctx, input }) => publicUser(await db.updateUserProfile(ctx.user.id, input))),
    changePassword: protectedProcedure
      .input(z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema }))
      .mutation(async ({ ctx, input }) => {
        if (!(await verifyPassword(input.currentPassword, ctx.user.passwordHash))) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Your current password is incorrect" });
        }
        await db.updateUserPassword(ctx.user.id, await hashPassword(input.newPassword));
        return { success: true };
      }),
  }),
  catalog: router({
    categories: publicProcedure.query(() => db.listActiveCategories()),
    list: publicProcedure
      .input(
        z
          .object({
            categorySlug: z.string().trim().max(180).optional(),
            query: z.string().trim().max(200).optional(),
            minPriceCents: z.number().int().min(0).optional(),
            maxPriceCents: z.number().int().min(0).optional(),
            minRating: z.number().min(0).max(5).optional(),
            availability: z.enum(["in_stock", "all"]).default("all"),
            sort: z.enum(["newest", "price_asc", "price_desc", "rating", "name"]).default("newest"),
            featuredOnly: z.boolean().optional(),
          })
          .merge(paginationSchema),
      )
      .query(({ input }) => db.listCatalogProducts(input)),
    bySlug: publicProcedure.input(z.object({ slug: slugSchema })).query(async ({ input }) => {
      const product = await db.getProductBySlug(input.slug);
      if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });
      return product;
    }),
  }),
  cart: router({
    get: protectedProcedure.query(({ ctx }) => db.getCartForUser(ctx.user.id)),
    add: protectedProcedure
      .input(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(100) }))
      .mutation(({ ctx, input }) => db.addCartItem(ctx.user.id, input.productId, input.quantity)),
    setQuantity: protectedProcedure
      .input(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(0).max(100) }))
      .mutation(({ ctx, input }) => db.setCartItemQuantity(ctx.user.id, input.productId, input.quantity)),
    remove: protectedProcedure
      .input(z.object({ productId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => db.setCartItemQuantity(ctx.user.id, input.productId, 0)),
  }),
  account: router({
    addresses: protectedProcedure.query(({ ctx }) => db.listAddressesForUser(ctx.user.id)),
    saveAddress: protectedProcedure
      .input(addressSchema.extend({ id: z.number().int().positive().optional() }))
      .mutation(({ ctx, input }) => db.saveAddress(ctx.user.id, toAddressInput(input), input.id)),
    deleteAddress: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        await db.deleteAddress(ctx.user.id, input.id);
        return { success: true };
      }),
  }),
  checkout: router({
    quote: protectedProcedure
      .input(z.object({ deliveryMethod: z.enum(["standard", "express"]) }))
      .query(async ({ ctx, input }) => {
        const cart = await db.getCartForUser(ctx.user.id);
        const shippingCents = db.deliveryChargeFor(input.deliveryMethod);
        return { ...cart, shippingCents, totalCents: cart.subtotalCents + shippingCents, paymentMethod: "cash_on_delivery" as const };
      }),
    placeOrder: protectedProcedure
      .input(z.object({ address: addressSchema, deliveryMethod: z.enum(["standard", "express"]), customerNote: z.string().trim().max(1000).optional(), saveAddress: z.boolean().default(false) }))
      .mutation(({ ctx, input }) => db.createOrderFromCart({
        userId: ctx.user.id,
        address: toAddressInput(input.address),
        deliveryMethod: input.deliveryMethod,
        customerNote: input.customerNote,
        saveAddress: input.saveAddress,
      })),
  }),
  orders: router({
    list: protectedProcedure.query(({ ctx }) => db.listOrdersForUser(ctx.user.id)),
    byId: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ ctx, input }) => {
      const order = await db.getOrderDetail(input.id, ctx.user.id);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      return order;
    }),
  }),
  reviews: router({
    eligibility: protectedProcedure
      .input(z.object({ productId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => ({ orderId: (await db.userCanReviewProduct(ctx.user.id, input.productId)) ?? null })),
    submit: protectedProcedure
      .input(z.object({ productId: z.number().int().positive(), rating: z.number().int().min(1).max(5), title: z.string().trim().max(180).optional(), body: z.string().trim().min(10).max(3000) }))
      .mutation(async ({ ctx, input }) => {
        const orderId = await db.userCanReviewProduct(ctx.user.id, input.productId);
        if (!canPublishCustomerReview(Boolean(orderId), false)) throw new TRPCError({ code: "FORBIDDEN", message: "Only customers with a delivered order can review this product" });
        try {
          await db.submitVerifiedReview({ ...input, userId: ctx.user.id, orderId });
        } catch (error) {
          if (String(error).includes("reviews_user_product_unique")) {
            throw new TRPCError({ code: "CONFLICT", message: "You have already reviewed this product" });
          }
          throw error;
        }
        return { success: true, moderationState: "pending" as const };
      }),
  }),
  admin: router({
    dashboard: adminProcedure.query(() => db.getAdminDashboard()),
    categories: router({
      list: adminProcedure.query(() => db.listAdminCategories()),
      create: adminProcedure.input(categoryCreateSchema).mutation(({ input }) => db.createCategory(input)),
      update: adminProcedure.input(categoryCreateSchema.partial().extend({ id: z.number().int().positive() })).mutation(({ input }) => {
        const { id, ...update } = input;
        return db.updateCategory(id, update);
      }),
      delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
        await db.archiveCategory(input.id);
        return { success: true };
      }),
    }),
    products: router({
      list: adminProcedure.query(() => db.listAdminProducts()),
      create: adminProcedure.input(productCreateSchema).mutation(({ input }) => db.createProduct(productPayload(input))),
      update: adminProcedure.input(productCreateSchema.partial().extend({ id: z.number().int().positive() })).mutation(({ input }) => {
        const { id, ...update } = input;
        return db.updateProduct(id, productUpdatePayload(update));
      }),
      delete: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
        await db.archiveProduct(input.id);
        return { success: true };
      }),
      images: adminProcedure.input(z.object({ productId: z.number().int().positive() })).query(({ input }) => db.listProductImages(input.productId)),
      uploadImage: adminProcedure
        .input(z.object({ productId: z.number().int().positive(), dataUrl: z.string().max(7_100_000), altText: z.string().trim().max(280).optional(), sortOrder: z.number().int().min(0).max(100).optional() }))
        .mutation(async ({ input }) => {
          const product = await db.getProductById(input.productId);
          if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });
          const file = parseImageDataUrl(input.dataUrl);
          const upload = await storagePut(`products/${product.id}/${crypto.randomUUID()}.${file.extension}`, file.bytes, file.contentType);
          return db.addProductImage({ productId: product.id, storageKey: upload.key, url: upload.url, altText: input.altText, sortOrder: input.sortOrder });
        }),
      deleteImage: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
        await db.deleteProductImage(input.id);
        return { success: true };
      }),
      reorderImages: adminProcedure.input(z.object({ productId: z.number().int().positive(), imageIds: z.array(z.number().int().positive()).min(1).max(20) })).mutation(({ input }) => db.reorderProductImages(input.productId, input.imageIds)),
    }),
    orders: router({
      list: adminProcedure.query(() => db.listAdminOrders()),
      byId: adminProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
        const order = await db.getOrderDetail(input.id);
        if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
        return order;
      }),
      updateStatus: adminProcedure
        .input(z.object({ orderId: z.number().int().positive(), status: orderStatusSchema, paymentStatus: z.enum(["pending", "collected", "refunded"]).optional(), note: z.string().trim().max(500).optional() }))
        .mutation(async ({ ctx, input }) => {
          const existing = await db.getOrderDetail(input.orderId);
          if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
          if (!canTransitionOrder(existing.status, input.status)) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot transition an order from ${existing.status} to ${input.status}` });
          }
          return db.updateOrderStatus({ ...input, changedByUserId: ctx.user.id });
        }),
    }),
    users: router({
      list: adminProcedure.query(() => db.listAdminUsers()),
      update: adminProcedure
        .input(z.object({ userId: z.number().int().positive(), role: z.enum(["user", "admin"]).optional(), isActive: z.boolean().optional() }))
        .mutation(async ({ ctx, input }) => {
          if (ctx.user.id === input.userId && input.isActive === false) throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot deactivate your own account" });
          await db.updateAdminUser(input);
          return { success: true };
        }),
    }),
    reviews: router({
      list: adminProcedure.query(() => db.listAdminReviews()),
      moderate: adminProcedure.input(z.object({ reviewId: z.number().int().positive(), status: z.enum(["approved", "rejected"]) })).mutation(async ({ ctx, input }) => {
        await db.moderateReview({ ...input, moderatedByUserId: ctx.user.id });
        return { success: true };
      }),
    }),
  }),
});

export type AppRouter = typeof appRouter;
