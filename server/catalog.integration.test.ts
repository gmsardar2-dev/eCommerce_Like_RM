import { describe, expect, it } from "vitest";
import { getProductById, listCatalogProducts, updateProduct } from "./db";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("seeded catalogue behavior", () => {
  it("matches keyword search case-insensitively and limits results to the selected category", async () => {
    const byKeyword = await listCatalogProducts({ query: "notebook", page: 1, pageSize: 12 });
    expect(byKeyword.items.map(item => item.name)).toContain("Forest Green Notebook");

    const stationery = await listCatalogProducts({ categorySlug: "stationery", page: 1, pageSize: 12 });
    expect(stationery.items.length).toBeGreaterThan(0);
    expect(stationery.items.every(item => item.category.slug === "stationery")).toBe(true);
  });

  it("enforces price, rating, stock, ascending-price sort, and page boundaries", async () => {
    const filtered = await listCatalogProducts({
      categorySlug: "stationery",
      minPriceCents: 5000,
      minRating: 0,
      availability: "in_stock",
      sort: "price_asc",
      page: 1,
      pageSize: 2,
    });
    expect(filtered.items.length).toBeGreaterThan(0);
    expect(filtered.items.every(item => item.priceCents >= 5000 && item.stockQuantity > 0)).toBe(true);
    expect(filtered.items[0]!.priceCents).toBeLessThanOrEqual(filtered.items.at(-1)!.priceCents);

    const nextPage = await listCatalogProducts({ categorySlug: "stationery", sort: "price_asc", page: 2, pageSize: 1 });
    expect(nextPage.page).toBe(2);
    expect(nextPage.total).toBeGreaterThanOrEqual(2);
    expect(nextPage.items[0]?.id).not.toBe(filtered.items[0]?.id);

    const noRatedSeedProducts = await listCatalogProducts({ minRating: 1, page: 1, pageSize: 12 });
    expect(noRatedSeedProducts.total).toBe(0);
  });

  it("archives and restores a product without losing its original active state", async () => {
    const firstPage = await listCatalogProducts({ page: 1, pageSize: 1 });
    const product = firstPage.items[0];
    expect(product).toBeDefined();
    const original = await getProductById(product!.id);
    expect(original).toBeDefined();

    try {
      await updateProduct(product!.id, { isActive: false });
      expect((await getProductById(product!.id))?.isActive).toBe(false);

      await updateProduct(product!.id, { isActive: true });
      expect((await getProductById(product!.id))?.isActive).toBe(true);
    } finally {
      await updateProduct(product!.id, { isActive: original!.isActive });
    }
  });
});
