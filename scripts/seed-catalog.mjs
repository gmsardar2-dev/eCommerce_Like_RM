import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { categories, productImages, products } from "../drizzle/schema.ts";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Load .env before running the catalog seed.");
}

const db = drizzle(process.env.DATABASE_URL);

const starterCategories = [
  { name: "Literature & Fiction", slug: "literature-fiction", description: "Novels and literary works for unhurried reading.", sortOrder: 1 },
  { name: "Children’s Books", slug: "childrens-books", description: "Stories, puzzles, and discoveries for young readers.", sortOrder: 2 },
  { name: "Stationery", slug: "stationery", description: "Well-made paper goods for everyday notes and plans.", sortOrder: 3 },
  { name: "Academic", slug: "academic", description: "Reference books and learning resources.", sortOrder: 4 },
];

const starterProducts = [
  {
    categorySlug: "literature-fiction", sku: "PAP-BOOK-001", slug: "the-habit-of-quiet-reading", name: "The Habit of Quiet Reading", brand: "Page & Pine Editions",
    shortDescription: "A compact reflection on building a meaningful reading practice.", description: "A beautifully typeset guide to making time for books, attention, and a slower intellectual life. This starter catalogue item can be edited or archived from the administrator console.",
    priceCents: 18500, compareAtPriceCents: 22000, stockQuantity: 24, isFeatured: true,
    imageUrl: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=85", imageAlt: "Stack of books in a warm reading space",
  },
  {
    categorySlug: "literature-fiction", sku: "PAP-BOOK-002", slug: "letters-from-the-rain", name: "Letters From the Rain", brand: "North House Press",
    shortDescription: "A contemplative collection of short fiction and essays.", description: "A softly paced collection for readers who enjoy intimate stories, reflective essays, and careful language. Replace this starter catalogue copy with your own licensed product data before launch.",
    priceCents: 24000, compareAtPriceCents: null, stockQuantity: 15, isFeatured: true,
    imageUrl: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=85", imageAlt: "Open book with pages visible",
  },
  {
    categorySlug: "childrens-books", sku: "PAP-KIDS-001", slug: "small-explorers-atlas", name: "Small Explorers Atlas", brand: "Bright Field Books",
    shortDescription: "Maps, puzzles, and gentle prompts for curious children.", description: "A colourful starter title designed to demonstrate the category, product page, stock display, and cart workflow. Add your own authorized catalogue details before commercial use.",
    priceCents: 32000, compareAtPriceCents: 36000, stockQuantity: 18, isFeatured: true,
    imageUrl: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=900&q=85", imageAlt: "Rows of books in a library",
  },
  {
    categorySlug: "stationery", sku: "PAP-NOTE-001", slug: "forest-green-notebook", name: "Forest Green Notebook", brand: "Paper Ritual",
    shortDescription: "A lined hardback notebook for notes, lists, and ideas.", description: "An understated notebook with a firm cover, clean pages, and a practical everyday format. This item demonstrates non-book product merchandising in the storefront.",
    priceCents: 9500, compareAtPriceCents: null, stockQuantity: 42, isFeatured: true,
    imageUrl: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85", imageAlt: "Notebook and pen on a desk",
  },
  {
    categorySlug: "academic", sku: "PAP-ACAD-001", slug: "thinking-in-systems-workbook", name: "Thinking in Systems Workbook", brand: "Study House",
    shortDescription: "A structured workbook for developing analytical habits.", description: "A focused learning companion with room for notes and exercises. It provides a ready-to-edit example of an academic product with current stock.",
    priceCents: 27500, compareAtPriceCents: 30000, stockQuantity: 12, isFeatured: false,
    imageUrl: "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=900&q=85", imageAlt: "Books arranged on shelves",
  },
  {
    categorySlug: "stationery", sku: "PAP-DESK-001", slug: "brass-bookmark-set", name: "Brass Bookmark Set", brand: "Paper Ritual",
    shortDescription: "A set of three slim brass bookmarks with a brushed finish.", description: "A simple desk accessory for readers who keep several books in progress. This starter item shows sale pricing, inventory, and image-gallery behavior.",
    priceCents: 6800, compareAtPriceCents: 8200, stockQuantity: 31, isFeatured: false,
    imageUrl: "https://images.unsplash.com/photo-1526243741027-444d633d7365?auto=format&fit=crop&w=900&q=85", imageAlt: "Book and reading accessories on a table",
  },
];

for (const category of starterCategories) {
  await db.insert(categories).values({ ...category, isActive: true }).onDuplicateKeyUpdate({ set: { name: category.name, description: category.description, sortOrder: category.sortOrder, isActive: true } });
}

for (const seed of starterProducts) {
  const category = (await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, seed.categorySlug)).limit(1))[0];
  if (!category) throw new Error(`Missing starter category: ${seed.categorySlug}`);
  const { categorySlug, imageUrl, imageAlt, ...product } = seed;
  await db.insert(products).values({ ...product, categoryId: category.id, isActive: true, averageRating: "0.00", reviewCount: 0 }).onDuplicateKeyUpdate({
    set: { categoryId: category.id, name: product.name, brand: product.brand, shortDescription: product.shortDescription, description: product.description, priceCents: product.priceCents, compareAtPriceCents: product.compareAtPriceCents, stockQuantity: product.stockQuantity, isActive: true, isFeatured: product.isFeatured },
  });
  const stored = (await db.select({ id: products.id }).from(products).where(eq(products.sku, product.sku)).limit(1))[0];
  if (!stored) throw new Error(`Unable to save starter product: ${product.sku}`);
  const existingImage = (await db.select({ id: productImages.id }).from(productImages).where(eq(productImages.productId, stored.id)).limit(1))[0];
  if (existingImage) {
    await db.update(productImages).set({ url: imageUrl, altText: imageAlt, sortOrder: 0 }).where(eq(productImages.id, existingImage.id));
  } else {
    await db.insert(productImages).values({ productId: stored.id, storageKey: `starter-catalog/${product.sku.toLowerCase()}.external`, url: imageUrl, altText: imageAlt, sortOrder: 0 });
  }
}

console.info(`Seeded ${starterCategories.length} categories and ${starterProducts.length} starter products. No user accounts, orders, reviews, ratings, or testimonials were created.`);
await db.$client.end();
