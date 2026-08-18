import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  like,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  addresses,
  cartItems,
  carts,
  categories,
  type InsertUser,
  orderEvents,
  orderItems,
  orders,
  productImages,
  products,
  reviews,
  type User,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { calculateCartSubtotal, calculateCheckoutTotals, normalizeCatalogSearchTerm } from "./commerceRules";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is unavailable");
  return db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await requireDb();
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const writable = ["name", "email", "passwordHash", "avatarUrl", "loginMethod", "role", "isActive", "lastSignedIn"] as const;
  for (const field of writable) {
    if (user[field] !== undefined) {
      values[field] = user[field] as never;
      updateSet[field] = user[field];
    }
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (user.openId === ENV.ownerOpenId && user.role === undefined) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const db = await requireDb();
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const db = await requireDb();
  const result = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return result[0];
}

export async function createLocalUser(input: { name: string; email: string; passwordHash: string }): Promise<User> {
  const db = await requireDb();
  const openId = `local_${crypto.randomUUID()}`;
  await db.insert(users).values({
    openId,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    passwordHash: input.passwordHash,
    loginMethod: "email_password",
    role: "user",
    isActive: true,
    lastSignedIn: new Date(),
  });
  const user = await getUserByOpenId(openId);
  if (!user) throw new Error("Could not create customer account");
  return user;
}

export async function updateUserProfile(userId: number, input: { name: string; email: string }): Promise<User> {
  const db = await requireDb();
  await db
    .update(users)
    .set({ name: input.name.trim(), email: input.email.trim().toLowerCase() })
    .where(eq(users.id, userId));
  const user = (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];
  if (!user) throw new Error("User not found");
  return user;
}

export async function updateUserPassword(userId: number, passwordHash: string): Promise<void> {
  const db = await requireDb();
  await db.update(users).set({ passwordHash, loginMethod: "email_password" }).where(eq(users.id, userId));
}

export type CatalogFilters = {
  categorySlug?: string;
  query?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  minRating?: number;
  availability?: "in_stock" | "all";
  sort?: "newest" | "price_asc" | "price_desc" | "rating" | "name";
  page?: number;
  pageSize?: number;
  featuredOnly?: boolean;
};

function catalogOrder(sort: CatalogFilters["sort"]) {
  switch (sort) {
    case "price_asc":
      return asc(products.priceCents);
    case "price_desc":
      return desc(products.priceCents);
    case "rating":
      return desc(products.averageRating);
    case "name":
      return asc(products.name);
    default:
      return desc(products.createdAt);
  }
}

async function imageMapForProducts(productIds: number[]) {
  if (productIds.length === 0) return new Map<number, typeof productImages.$inferSelect[]>();
  const db = await requireDb();
  const rows = await db
    .select()
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.sortOrder), asc(productImages.id));
  const result = new Map<number, typeof productImages.$inferSelect[]>();
  for (const image of rows) {
    result.set(image.productId, [...(result.get(image.productId) ?? []), image]);
  }
  return result;
}

export async function listCatalogProducts(filters: CatalogFilters = {}) {
  const db = await requireDb();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, filters.pageSize ?? 12));
  const conditions = [eq(products.isActive, true), eq(categories.isActive, true)];
  if (filters.categorySlug) conditions.push(eq(categories.slug, filters.categorySlug));
  if (filters.query?.trim()) {
    const term = normalizeCatalogSearchTerm(filters.query);
    conditions.push(
      or(
        like(sql`lower(${products.name})`, term),
        like(sql`lower(${products.brand})`, term),
        like(sql`lower(${products.sku})`, term),
      )!,
    );
  }
  if (filters.minPriceCents !== undefined) conditions.push(gte(products.priceCents, filters.minPriceCents));
  if (filters.maxPriceCents !== undefined) conditions.push(lte(products.priceCents, filters.maxPriceCents));
  if (filters.minRating !== undefined) conditions.push(gte(products.averageRating, filters.minRating.toFixed(2)));
  if (filters.availability === "in_stock") conditions.push(gte(products.stockQuantity, 1));
  if (filters.featuredOnly) conditions.push(eq(products.isFeatured, true));
  const where = and(...conditions);

  const [rows, countResult] = await Promise.all([
    db
      .select({ product: products, category: categories })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(where)
      .orderBy(catalogOrder(filters.sort), asc(products.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(where),
  ]);
  const images = await imageMapForProducts(rows.map(row => row.product.id));
  return {
    items: rows.map(({ product, category }) => ({
      ...product,
      category,
      images: images.get(product.id) ?? [],
      primaryImageUrl: images.get(product.id)?.[0]?.url ?? null,
    })),
    total: Number(countResult[0]?.count ?? 0),
    page,
    pageSize,
  };
}

export async function listActiveCategories() {
  const db = await requireDb();
  return db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function getProductBySlug(slug: string) {
  const db = await requireDb();
  const row = (
    await db
      .select({ product: products, category: categories })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.slug, slug), eq(products.isActive, true), eq(categories.isActive, true)))
      .limit(1)
  )[0];
  if (!row) return undefined;
  const [images, reviewRows] = await Promise.all([
    db.select().from(productImages).where(eq(productImages.productId, row.product.id)).orderBy(asc(productImages.sortOrder), asc(productImages.id)),
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        title: reviews.title,
        body: reviews.body,
        createdAt: reviews.createdAt,
        customerName: users.name,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(and(eq(reviews.productId, row.product.id), eq(reviews.status, "approved")))
      .orderBy(desc(reviews.createdAt)),
  ]);
  return { ...row.product, category: row.category, images, reviews: reviewRows };
}

export async function getProductById(productId: number) {
  const db = await requireDb();
  return (await db.select().from(products).where(eq(products.id, productId)).limit(1))[0];
}

export async function getOrCreateCart(userId: number) {
  const db = await requireDb();
  await db
    .insert(carts)
    .values({ userId })
    .onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });
  const cart = (await db.select().from(carts).where(eq(carts.userId, userId)).limit(1))[0];
  if (!cart) throw new Error("Could not create customer cart");
  return cart;
}

export async function getCartForUser(userId: number) {
  const db = await requireDb();
  const cart = await getOrCreateCart(userId);
  const lines = await db
    .select({ item: cartItems, product: products, category: categories })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(cartItems.cartId, cart.id))
    .orderBy(desc(cartItems.updatedAt));
  const images = await imageMapForProducts(lines.map(line => line.product.id));
  const items = lines.map(({ item, product, category }) => ({
    ...item,
    product: { ...product, category, primaryImageUrl: images.get(product.id)?.[0]?.url ?? null },
    lineTotalCents: product.priceCents * item.quantity,
  }));
  return {
    id: cart.id,
    items,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    subtotalCents: calculateCartSubtotal(items.map(item => ({ priceCents: item.product.priceCents, quantity: item.quantity }))),
  };
}

export async function setCartItemQuantity(userId: number, productId: number, quantity: number) {
  const db = await requireDb();
  const product = await getProductById(productId);
  if (!product || !product.isActive) throw new Error("This product is no longer available");
  if (quantity > product.stockQuantity) throw new Error("Requested quantity exceeds available stock");
  const cart = await getOrCreateCart(userId);
  if (quantity <= 0) {
    await db.delete(cartItems).where(and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, productId)));
  } else {
    await db
      .insert(cartItems)
      .values({ cartId: cart.id, productId, quantity })
      .onDuplicateKeyUpdate({ set: { quantity, updatedAt: new Date() } });
  }
  return getCartForUser(userId);
}

export async function addCartItem(userId: number, productId: number, quantity: number) {
  const db = await requireDb();
  const cart = await getOrCreateCart(userId);
  const existing = (
    await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, productId)))
      .limit(1)
  )[0];
  return setCartItemQuantity(userId, productId, (existing?.quantity ?? 0) + quantity);
}

export async function listAddressesForUser(userId: number) {
  const db = await requireDb();
  return db.select().from(addresses).where(eq(addresses.userId, userId)).orderBy(desc(addresses.isDefault), desc(addresses.updatedAt));
}

export type AddressInput = {
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  region?: string | null;
  postalCode?: string | null;
  country: string;
  isDefault?: boolean;
};

export async function saveAddress(userId: number, input: AddressInput, addressId?: number) {
  const db = await requireDb();
  if (input.isDefault) await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
  if (addressId) {
    const owned = (await db.select().from(addresses).where(and(eq(addresses.id, addressId), eq(addresses.userId, userId))).limit(1))[0];
    if (!owned) throw new Error("Address not found");
    await db.update(addresses).set(input).where(eq(addresses.id, addressId));
    return (await db.select().from(addresses).where(eq(addresses.id, addressId)).limit(1))[0];
  }
  const result = await db.insert(addresses).values({ userId, ...input });
  const insertedId = Number(result[0].insertId);
  return (await db.select().from(addresses).where(eq(addresses.id, insertedId)).limit(1))[0];
}

export async function deleteAddress(userId: number, addressId: number) {
  const db = await requireDb();
  await db.delete(addresses).where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)));
}

export function deliveryChargeFor(method: "standard" | "express") {
  return calculateCheckoutTotals(0, method).shippingCents;
}

export async function createOrderFromCart(input: {
  userId: number;
  address: AddressInput;
  deliveryMethod: "standard" | "express";
  customerNote?: string;
  saveAddress?: boolean;
}) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const cart = (await tx.select().from(carts).where(eq(carts.userId, input.userId)).limit(1))[0];
    if (!cart) throw new Error("Your cart is empty");
    const lineRows = await tx
      .select({ item: cartItems, product: products })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.cartId, cart.id));
    if (lineRows.length === 0) throw new Error("Your cart is empty");
    const imageRows = await tx
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, lineRows.map(line => line.product.id)))
      .orderBy(asc(productImages.sortOrder), asc(productImages.id));
    const primaryImages = new Map<number, string>();
    for (const image of imageRows) if (!primaryImages.has(image.productId)) primaryImages.set(image.productId, image.url);

    for (const line of lineRows) {
      if (!line.product.isActive || line.product.stockQuantity < line.item.quantity) {
        throw new Error(`${line.product.name} is no longer available in the requested quantity`);
      }
    }

    const subtotalCents = lineRows.reduce((total, line) => total + line.product.priceCents * line.item.quantity, 0);
    const { shippingCents, totalCents } = calculateCheckoutTotals(subtotalCents, input.deliveryMethod);
    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const orderResult = await tx.insert(orders).values({
      orderNumber,
      userId: input.userId,
      status: "pending",
      paymentMethod: "cash_on_delivery",
      paymentStatus: "pending",
      deliveryMethod: input.deliveryMethod,
      recipientName: input.address.recipientName,
      phone: input.address.phone,
      addressLine1: input.address.addressLine1,
      addressLine2: input.address.addressLine2 ?? null,
      city: input.address.city,
      region: input.address.region ?? null,
      postalCode: input.address.postalCode ?? null,
      country: input.address.country,
      subtotalCents,
      shippingCents,
      totalCents,
      customerNote: input.customerNote?.trim() || null,
    });
    const orderId = Number(orderResult[0].insertId);
    await tx.insert(orderItems).values(
      lineRows.map(line => ({
        orderId,
        productId: line.product.id,
        productName: line.product.name,
        productSku: line.product.sku,
        productImageUrl: primaryImages.get(line.product.id) ?? null,
        unitPriceCents: line.product.priceCents,
        quantity: line.item.quantity,
        lineTotalCents: line.product.priceCents * line.item.quantity,
      })),
    );
    await tx.insert(orderEvents).values({ orderId, status: "pending", note: "Order placed with cash on delivery", changedByUserId: input.userId });
    for (const line of lineRows) {
      const result = await tx
        .update(products)
        .set({ stockQuantity: sql`${products.stockQuantity} - ${line.item.quantity}` })
        .where(and(eq(products.id, line.product.id), gte(products.stockQuantity, line.item.quantity)));
      if (result[0].affectedRows !== 1) {
        throw new Error(`${line.product.name} stock changed while your order was being placed`);
      }
    }
    await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    if (input.saveAddress) {
      if (input.address.isDefault) await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, input.userId));
      await tx.insert(addresses).values({ userId: input.userId, ...input.address });
    }
    return { orderId, orderNumber, totalCents };
  });
}

export async function listOrdersForUser(userId: number) {
  const db = await requireDb();
  return db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.placedAt));
}

export async function getOrderDetail(orderId: number, userId?: number) {
  const db = await requireDb();
  const orderConditions = userId ? and(eq(orders.id, orderId), eq(orders.userId, userId)) : eq(orders.id, orderId);
  const order = (await db.select().from(orders).where(orderConditions).limit(1))[0];
  if (!order) return undefined;
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, orderId)).orderBy(asc(orderEvents.createdAt)),
  ]);
  return { ...order, items, events };
}

export async function userCanReviewProduct(userId: number, productId: number) {
  const db = await requireDb();
  const row = (
    await db
      .select({ orderId: orders.id })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(and(eq(orders.userId, userId), eq(orders.status, "delivered"), eq(orderItems.productId, productId)))
      .limit(1)
  )[0];
  return row?.orderId;
}

export async function recalculateProductRating(productId: number) {
  const db = await requireDb();
  const aggregate = (
    await db
      .select({ average: sql<string | null>`avg(${reviews.rating})`, count: sql<number>`count(*)` })
      .from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.status, "approved")))
  )[0];
  await db
    .update(products)
    .set({ averageRating: Number(aggregate?.average ?? 0).toFixed(2), reviewCount: Number(aggregate?.count ?? 0) })
    .where(eq(products.id, productId));
}

export async function submitVerifiedReview(input: {
  userId: number;
  productId: number;
  orderId: number;
  rating: number;
  title?: string;
  body?: string;
}) {
  const db = await requireDb();
  await db.insert(reviews).values({
    userId: input.userId,
    productId: input.productId,
    orderId: input.orderId,
    rating: input.rating,
    title: input.title?.trim() || null,
    body: input.body?.trim() || null,
    status: "pending",
  });
}

export async function listAdminCategories() {
  const db = await requireDb();
  return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function createCategory(input: typeof categories.$inferInsert) {
  const db = await requireDb();
  const result = await db.insert(categories).values(input);
  return (await db.select().from(categories).where(eq(categories.id, Number(result[0].insertId))).limit(1))[0];
}

export async function updateCategory(categoryId: number, input: Partial<typeof categories.$inferInsert>) {
  const db = await requireDb();
  await db.update(categories).set(input).where(eq(categories.id, categoryId));
  return (await db.select().from(categories).where(eq(categories.id, categoryId)).limit(1))[0];
}

export async function archiveCategory(categoryId: number) {
  const db = await requireDb();
  await db.update(categories).set({ isActive: false }).where(eq(categories.id, categoryId));
}

export async function listAdminProducts() {
  const db = await requireDb();
  const rows = await db
    .select({ product: products, category: categories })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .orderBy(desc(products.updatedAt));
  const images = await imageMapForProducts(rows.map(row => row.product.id));
  return rows.map(({ product, category }) => ({
    ...product,
    category,
    images: images.get(product.id) ?? [],
    primaryImageUrl: images.get(product.id)?.[0]?.url ?? null,
  }));
}

export async function createProduct(input: typeof products.$inferInsert) {
  const db = await requireDb();
  const result = await db.insert(products).values(input);
  return getProductById(Number(result[0].insertId));
}

export async function updateProduct(productId: number, input: Partial<typeof products.$inferInsert>) {
  const db = await requireDb();
  await db.update(products).set(input).where(eq(products.id, productId));
  return getProductById(productId);
}

export async function archiveProduct(productId: number) {
  const db = await requireDb();
  await db.update(products).set({ isActive: false, isFeatured: false }).where(eq(products.id, productId));
}

export async function addProductImage(input: {
  productId: number;
  storageKey: string;
  url: string;
  altText?: string;
  sortOrder?: number;
}) {
  const db = await requireDb();
  const result = await db.insert(productImages).values({
    ...input,
    altText: input.altText?.trim() || null,
    sortOrder: input.sortOrder ?? 0,
  });
  return (await db.select().from(productImages).where(eq(productImages.id, Number(result[0].insertId))).limit(1))[0];
}

export async function listProductImages(productId: number) {
  const db = await requireDb();
  return db.select().from(productImages).where(eq(productImages.productId, productId)).orderBy(asc(productImages.sortOrder), asc(productImages.id));
}

export async function deleteProductImage(imageId: number) {
  const db = await requireDb();
  await db.delete(productImages).where(eq(productImages.id, imageId));
}

export async function reorderProductImages(productId: number, imageIds: number[]) {
  const db = await requireDb();
  const existing = await listProductImages(productId);
  if (existing.length !== imageIds.length || !imageIds.every(id => existing.some(image => image.id === id))) {
    throw new Error("Invalid image order");
  }
  await Promise.all(imageIds.map((id, index) => db.update(productImages).set({ sortOrder: index }).where(eq(productImages.id, id))));
  return listProductImages(productId);
}

export async function listAdminOrders() {
  const db = await requireDb();
  return db
    .select({ order: orders, customerName: users.name, customerEmail: users.email })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .orderBy(desc(orders.placedAt));
}

export async function updateOrderStatus(input: {
  orderId: number;
  status: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
  note?: string;
  changedByUserId: number;
  paymentStatus?: "pending" | "collected" | "refunded";
}) {
  const db = await requireDb();
  const order = (await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1))[0];
  if (!order) throw new Error("Order not found");
  await db
    .update(orders)
    .set({ status: input.status, ...(input.paymentStatus ? { paymentStatus: input.paymentStatus } : {}) })
    .where(eq(orders.id, input.orderId));
  await db.insert(orderEvents).values({
    orderId: input.orderId,
    status: input.status,
    note: input.note?.trim() || null,
    changedByUserId: input.changedByUserId,
  });
  return getOrderDetail(input.orderId);
}

export async function listAdminUsers() {
  const db = await requireDb();
  return db
    .select({
      id: users.id,
      openId: users.openId,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      loginMethod: users.loginMethod,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      lastSignedIn: users.lastSignedIn,
      orderCount: sql<number>`count(${orders.id})`,
    })
    .from(users)
    .leftJoin(orders, eq(orders.userId, users.id))
    .groupBy(users.id)
    .orderBy(desc(users.createdAt));
}

export async function updateAdminUser(input: {
  userId: number;
  role?: "user" | "admin";
  isActive?: boolean;
}) {
  const db = await requireDb();
  await db.update(users).set({ ...(input.role ? { role: input.role } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}) }).where(eq(users.id, input.userId));
}

export async function listAdminReviews() {
  const db = await requireDb();
  return db
    .select({ review: reviews, productName: products.name, productSlug: products.slug, customerName: users.name, customerEmail: users.email })
    .from(reviews)
    .innerJoin(products, eq(reviews.productId, products.id))
    .innerJoin(users, eq(reviews.userId, users.id))
    .orderBy(desc(reviews.createdAt));
}

export async function moderateReview(input: {
  reviewId: number;
  status: "approved" | "rejected";
  moderatedByUserId: number;
}) {
  const db = await requireDb();
  const review = (await db.select().from(reviews).where(eq(reviews.id, input.reviewId)).limit(1))[0];
  if (!review) throw new Error("Review not found");
  await db
    .update(reviews)
    .set({ status: input.status, moderatedByUserId: input.moderatedByUserId, moderatedAt: new Date() })
    .where(eq(reviews.id, input.reviewId));
  await recalculateProductRating(review.productId);
}

export async function getAdminDashboard() {
  const db = await requireDb();
  const [sales, orderStats, customerStats, recentOrders] = await Promise.all([
    db.select({ totalSalesCents: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.totalCents} else 0 end), 0)` }).from(orders),
    db.select({ totalOrders: sql<number>`count(*)`, pendingOrders: sql<number>`sum(case when ${orders.status} in ('pending', 'confirmed', 'processing') then 1 else 0 end)` }).from(orders),
    db.select({ totalCustomers: sql<number>`count(*)` }).from(users).where(eq(users.role, "user")),
    db
      .select({ order: orders, customerName: users.name, customerEmail: users.email })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.placedAt))
      .limit(8),
  ]);
  return {
    totalSalesCents: Number(sales[0]?.totalSalesCents ?? 0),
    totalOrders: Number(orderStats[0]?.totalOrders ?? 0),
    pendingOrders: Number(orderStats[0]?.pendingOrders ?? 0),
    totalCustomers: Number(customerStats[0]?.totalCustomers ?? 0),
    recentOrders,
  };
}
