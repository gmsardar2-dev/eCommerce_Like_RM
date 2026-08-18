# Release Verification Report

## Scope

This report records the final verification performed against the Book World eCommerce platform after the starter catalogue was seeded. The sample catalogue contains products and categories only. It deliberately contains **no fabricated customer accounts, orders, customer ratings, or customer reviews**.

## Automated Verification

| Check | Result | Evidence |
|---|---|---|
| Static type check | Passed | `pnpm check` completed with no TypeScript errors. |
| Automated test suite | Passed | `pnpm test` completed with **4 test files and 16 tests passing**. |
| Production web build | Passed | `pnpm build` generated the browser bundle and Node server bundle. |
| Release smoke check | Passed | The home page, catalogue page, and `catalog.categories` API endpoint all returned HTTP 200. |
| Starter catalogue seed | Passed | `pnpm db:seed` completed idempotently and exits cleanly. |
| Android debug build | Passed | The Android project compiled to a debug APK using Android SDK API 36 and JDK 17. |
| Android signed release build | Passed | A release APK and AAB were built for `https://shop.bookworld.com` using a 4096-bit RSA temporary Book World upload certificate; APK v2 signature verification passed and the AAB signer certificate was inspected. |

The unit and integration tests cover checkout and cart totals, invalid monetary and quantity values, order-status transitions, verified-review eligibility, case-insensitive catalogue search normalization, catalogue search/category/price/rating/stock/sort/pagination behavior, administrator access denial, and partial product-update behavior.

## Populated Catalogue Verification

The seeded catalogue was queried through the running API. The following flows returned the expected populated results:

| Flow | Verification |
|---|---|
| Keyword search | A lowercase `notebook` query returns **Forest Green Notebook**, confirming case-insensitive matching. |
| Category filter | The `stationery` category returns products whose category is stationery. |
| Price and availability filters | A `minPriceCents` threshold together with `in_stock` returns only stocked products at or above the requested price. |
| Rating filter | The default unreviewed starter catalogue returns no products for `minRating: 1`, which is expected because ratings are not fabricated. |
| Sort and pagination | Ascending-price ordering and a second page produce consistent, distinct results. |

## Visual Review

Desktop and 375 px mobile captures were reviewed after seeding. The homepage has populated featured-product and new-arrival shelves, editorial category tiles, and branded guidance panels. The catalogue shows the filter panel and six starter products; the product detail page shows the gallery, stock indicator, quantity control, cash-on-delivery panel, and an explicit empty genuine-review state. The empty cart is presented as an intentional branded state rather than a raw placeholder. The mobile administrator overview keeps the most important operational metrics and the product-creation action visible without horizontal overflow.

## Signing-Key Release Control

The supplied Android APK and AAB are signed release artifacts configured for `https://shop.bookworld.com`. They use a **temporary demo upload key** created at the owner’s request. Before any real Play Console upload, move the keystore into owner-controlled secure storage, change its keystore and key passwords, record the certificate fingerprint in the Play Console workflow, and retain an offline recovery copy.

> **Deployment prerequisite:** At release verification time, `shop.bookworld.com` did not resolve in public DNS. Deploy the Book World service, create the public DNS record, and provision a valid HTTPS certificate before testing the host-configured Android app on a device or uploading it to Play Console.

Follow [ANDROID_PLAY_STORE.md](./ANDROID_PLAY_STORE.md) for the exact owner-controlled signing and submission process.

## Handover References

| Need | File |
|---|---|
| Architecture and data model | [ARCHITECTURE.md](../ARCHITECTURE.md) |
| Ubuntu deployment | [DEPLOY_UBUNTU.md](./DEPLOY_UBUNTU.md) |
| Android and Play Store release | [ANDROID_PLAY_STORE.md](./ANDROID_PLAY_STORE.md) |
| Required environment variables | [ENVIRONMENT_TEMPLATE.txt](./ENVIRONMENT_TEMPLATE.txt) and [`.env.template`](../.env.template) |
| Source references | [RESEARCH_SOURCES.md](./RESEARCH_SOURCES.md) |
