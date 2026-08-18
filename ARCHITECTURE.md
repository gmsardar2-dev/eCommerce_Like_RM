# ECommerce Platform Architecture

## Product definition

This project is a single-store, mobile-responsive commerce platform designed for browsing, basket management, cash-on-delivery checkout, order fulfilment, and store administration. It supports a public customer storefront and a protected administration workspace in one TypeScript codebase. The application will use the supplied React, Express, tRPC, Drizzle, and MySQL/TiDB foundation so that the frontend and backend share validated procedure contracts.

The visual language is **editorial commerce** rather than a direct reproduction of another retailer. Storefront pages use warm paper backgrounds, near-black text, restrained borders, large book-cover-style product imagery, and an emerald purchasing accent. The administration workspace prioritizes information density, high-contrast status indicators, and clear data tables.

## System boundaries

| Layer | Technology | Responsibility |
|---|---|---|
| Customer and administrator UI | React 19, Tailwind CSS, Wouter, shadcn/ui | Responsive screens, accessible form controls, query and mutation states, and role-aware navigation. |
| Application server | Express 4 and tRPC 11 | Typed request validation, authentication endpoints, permissions, commerce workflows, and error handling. |
| Persistence | MySQL/TiDB through Drizzle ORM | Transactional entities, relationships, stock/order consistency, and queryable management data. |
| Image storage | S3-compatible project storage | Product image bytes; the database stores only each storage key, URL, alt text, and ordering metadata. |
| Deployment target | Ubuntu 22.04+ | Node.js service managed by PM2, Nginx reverse proxy, MySQL 8, HTTPS certificates, and environment-based configuration. |
| Android client | Android React Native client | A separate mobile shopping client consuming the same public API contract, with release-package and Play Store documentation. |

## Roles and security model

The platform has two application roles: **customer** and **administrator**. Customer accounts may update only their own profile, saved addresses, cart, orders, and eligible reviews. Administrators may manage catalog records, product imagery, user roles, review moderation, and all orders. Every server procedure enforces ownership or administrative role checks before reading or changing non-public records.

Email/password account credentials will be stored as salted, one-way password hashes. Session state will be delivered only in secure, HTTP-only cookies. All mutation inputs will be validated on the server with schemas, inventory will be checked before an order is created, and order lines will retain immutable product-title, SKU, image, and unit-price snapshots so historic orders remain accurate after a product changes.

## Core domain model

| Entity | Primary purpose | Important relationships |
|---|---|---|
| `users` | Customer or administrator identity and account profile. | Owns addresses, carts, orders, and reviews. |
| `categories` | Browsable product taxonomy with display ordering. | Has many products. |
| `products` | Sellable catalog record, price, stock, description, and merchandising metadata. | Belongs to one category; has many images, cart items, order items, and reviews. |
| `product_images` | Ordered, alt-described images stored outside the database. | Belongs to one product. |
| `carts` and `cart_items` | Persistent active basket per signed-in user. | Cart lines refer to products and retain a quantity only. |
| `addresses` | Reusable delivery address records. | Belongs to a user; an order stores a delivery-address snapshot. |
| `orders` and `order_items` | Checkout result, delivery/payment state, and financial totals. | Order lines reference products and preserve historical snapshots. |
| `reviews` | Verified-purchaser product feedback. | One user may submit one review per product after a delivered order; reviews must be approved before publication. |

## Order lifecycle

An order begins as `pending` when cash-on-delivery checkout succeeds. An administrator may progress it to `confirmed`, `processing`, `shipped`, and `delivered`, or cancel it before delivery. The customer can view the current state and timestamped status information in their order history. Cash-on-delivery begins as `pending` payment and can be marked `collected` by an administrator only when appropriate.

> A product review is eligible only when the requesting customer purchased that product in an order whose fulfilment state is `delivered`. No fabricated customer accounts, reviews, ratings, or order records will be supplied as starter data.

## Screen map

| Area | Routes and responsibilities |
|---|---|
| Storefront | Home, catalog, category listing, search, product detail, cart, checkout, sign in, registration, account, addresses, orders, and order detail. |
| Admin workspace | Sales dashboard, product list/editor, category list/editor, order list/detail, customer management, review moderation, and media upload controls. |
| Shared UI | Responsive header, search field, category navigation, cart count, footer, toast feedback, loading states, empty states, and error boundaries. |

## Checkout invariants

At checkout, the server will require a signed-in customer, at least one cart line, a valid delivery address, a supported delivery method, and sufficient active product inventory. The only supported payment method is `cash_on_delivery`. The order creation procedure will calculate prices and delivery charges from server-side records, save order snapshots, decrement inventory, and clear the active cart inside one database transaction.

## API organization

The tRPC application router will be separated into small feature routers: `auth`, `catalog`, `cart`, `checkout`, `orders`, `reviews`, and `admin`. This keeps public catalog access separate from protected account actions and administrator-only operations. The web UI and Android client will use these same logically grouped contracts; server-side rules remain the source of truth.

## Production configuration

The project package will include an `.env.example`, database migrations, a safe sample-catalog seeder, a PM2 ecosystem file, Nginx server block, and scripts for build, migration, seed, service restart, backup, and release verification. Production credentials, domain names, email-provider details, and image-storage credentials are intentionally supplied through environment variables rather than embedded in source control.
