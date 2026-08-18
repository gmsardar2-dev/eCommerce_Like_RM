# Book World Local Testing and Release Handover

## Included deliverables

The delivered source archive contains the complete web application, MySQL/Drizzle schema and migrations, database seed script, Ubuntu deployment scripts, Android source, tests, and all project documentation. Dependency folders, generated build output, environment files, and signing credentials are deliberately excluded.

| Deliverable | Purpose |
|---|---|
| `book-world-complete-project.zip` | Complete deployable source project without dependencies or secrets. |
| `book-world-release.apk` | Signed Android release APK for direct local device testing. |
| `book-world-release.aab` | Signed Android App Bundle for future Play Console submission. |
| `book-world-upload-demo.jks` | Temporary owner-controlled upload keystore. Keep it offline and do not commit it. |
| `BOOK_WORLD_DEMO_KEY_DETAILS.txt` | Temporary alias/password and certificate fingerprints; treat as confidential. |
| `SHA256SUMS.txt` and `book-world-source-SHA256SUM.txt` | Integrity manifests for the delivered artifacts. |

## Local web application test

Install Node.js 22, pnpm, and MySQL 8 or compatible TiDB/MySQL on the local Ubuntu system. Extract the source archive, create `.env` from `.env.template`, configure `DATABASE_URL` and the other listed variables, then install and start the project.

```bash
unzip book-world-complete-project.zip
cd rokomari-clone
cp .env.template .env
# Edit .env with local database and OAuth settings.
pnpm install --frozen-lockfile
pnpm drizzle-kit migrate
pnpm db:seed
pnpm dev
```

Open the local URL printed by the application. Confirm the home page, catalogue search/filter controls, customer registration/login, cart, cash-on-delivery checkout, account order history, and administrator workflows. The first authenticated owner account is assigned the administrator role according to the configured owner identifier.

## Local Android test

Copy `book-world-release.apk` to an Android device and install it from a trusted file manager after enabling the device’s permitted unknown-source installation setting. The app is configured to load `https://shop.bookworld.com`; because that hostname is not yet publicly resolvable, the app will not complete an end-to-end storefront test until you deploy the web application and configure public DNS plus TLS.

## Production deployment and Play Store prerequisite

Follow [DEPLOY_UBUNTU.md](./DEPLOY_UBUNTU.md) to deploy the web application. Point the `shop.bookworld.com` DNS record to the Ubuntu server, enable HTTPS with the included Certbot script, and verify the URL in a normal browser before testing the Android app. Only after the live host works should you upload the AAB to a Google Play internal-testing track.

Before any Play Console upload, move the temporary keystore to secure owner-controlled storage and change its passwords using the instructions in the confidential key-details file. Keep an offline recovery copy. Losing the upload key can complicate future app updates.
