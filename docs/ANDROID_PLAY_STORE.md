# Android Client and Play Store Release Guide

## What the Android client provides

The `android/` directory contains a Kotlin Android application that securely loads the deployed Book World storefront in a native application shell. It preserves the same product catalogue, authentication, cart, cash-on-delivery checkout, customer order history, and administrator image-upload workflow as the web application because it uses the same deployed store. It is intentionally **not** a static demo or a duplicated catalog.

The app enables the web capabilities needed by the commerce UI—JavaScript, DOM storage, selected-document upload, pull-to-refresh, and back-stack navigation—but it restricts in-app browsing to the configured HTTPS store domain. Links to other domains open in the user’s external browser. It uses no `addJavascriptInterface` bridge, disables clear-text transport, disables arbitrary file access, and enables Safe Browsing when the installed WebView supports it. Android’s guidance states that JavaScript is disabled in WebView by default and warns against exposing a JavaScript interface to untrusted content; the implementation uses JavaScript only for the controlled, configured store host. [1]

| Item | Implemented value | Release action |
|---|---|---|
| Package ID | `com.pageandpine.shop` | Change only before the first Play submission if you own another identifier |
| Minimum Android version | Android 8.0, API 26 | Retain unless product support requirements differ |
| Compile/target API | Android 16, API 36 | Keep current at release time |
| Store base URL | `https://shop.bookworld.com` | Configured production HTTPS storefront URL |
| Debug output | APK | Suitable for local device testing only |
| Release output | AAB, signed with upload key | Upload to Google Play Console |

> **Important:** The client is configured for `https://shop.bookworld.com`. Before distribution, confirm that this host is deployed with a valid TLS certificate and routes to the production Book World storefront. Do not ship the application until that host is live.

## 1. Install the Android build prerequisites

Install Android Studio on a workstation or build server, then use its SDK Manager to install **Android SDK Platform 36**, Android SDK Build-Tools, Android SDK Command-line Tools, and a matching emulator image if you plan to test an emulator. The project requires a compatible JDK and Gradle; Android Studio will prompt to install missing SDK components during the first Gradle sync.

The project targets API 36 because Google Play’s published requirement says that from **31 August 2026**, new apps and updates must target Android 16 (API 36) or higher. [2]

## 2. Configure the production URL and perform a debug build

The `STORE_URL` literal in `android/app/build.gradle.kts` is configured for `https://shop.bookworld.com`. It must exactly match the host used by Nginx and the TLS certificate. Then open `android/` in Android Studio, complete the Gradle sync, select a device or emulator, and run the `app` configuration.

For a command-line build, use the Gradle wrapper after Android Studio has generated it or after you add the standard Gradle wrapper files:

```bash
cd android
./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
```

Validate that the app can browse the catalogue, add a product to cart, sign in, place a cash-on-delivery order, revisit the order from account history, refresh the page, follow internal links, and return from an external link. If testing administrator image uploads, sign in as an approved administrator and select a real image through the system picker.

## 3. Create and protect the upload key

Create the upload key on the controlled release workstation. Do not place this key in the Git repository, shared drive, chat, or application bundle.

```bash
keytool -genkeypair -v \
  -keystore "$HOME/page-and-pine-upload.jks" \
  -alias page-and-pine-upload \
  -keyalg RSA -keysize 4096 -validity 10000

cp app/release.properties.template release.properties
nano release.properties
chmod 600 release.properties "$HOME/page-and-pine-upload.jks"
```

Android requires digitally signed APKs before installation or updates. For an Android App Bundle, the bundle is signed with an upload key before it is uploaded, and Play App Signing manages the distribution-signing step. [3]

## 4. Build the release APK and the Play Store AAB

After configuring `release.properties`, build both artifacts. The signed APK is useful for direct QA on devices; the signed AAB is the primary upload artifact for a new Google Play release.

```bash
cd android
./gradlew clean assembleRelease bundleRelease
ls -lh app/build/outputs/apk/release/app-release.apk
ls -lh app/build/outputs/bundle/release/app-release.aab
```

Google Play requires new applications to be published with the Android App Bundle format and uses the bundle to create optimized APKs for device configurations. [4]

## 5. Google Play Console submission sequence

Create the app in your own Google Play Console account, choose the package ID `com.pageandpine.shop`, and enable **Play App Signing**. Upload the AAB first to an internal testing track. Add test users, install through the Play testing link, and repeat the end-to-end commerce test with the production HTTPS host before promoting the release.

Complete the store listing, privacy policy URL, app access declaration, content rating questionnaire, data-safety disclosure, target-audience declaration, screenshots, and contact email based on your actual business practices. Do not claim that the app collects, shares, or supports features that are not present, and do not invent review or rating content for the listing. Once every required Play Console declaration is accurate, create the production release and submit it for review.

| Pre-submission control | Expected evidence |
|---|---|
| HTTPS URL | Valid certificate and no mixed-content errors in the app |
| Upload key | Password-protected keystore and offline recovery copy under your control |
| AAB | `app-release.aab`, signed with the configured upload key |
| Target API | `targetSdk = 36` or newer at actual submission time |
| Privacy policy | Public business-specific URL matching actual data processing |
| Test evidence | Internal-track order, login, logout, cart, checkout, external-link, and upload-path results |
| Store assets | Real screenshots, accurate app description, and approved brand artwork |

## References

[1]: https://developer.android.com/develop/ui/views/layout/webapps/webview "Build web apps in WebView"
[2]: https://developer.android.com/google/play/requirements/target-sdk "Meet Google Play's target API level requirement"
[3]: https://developer.android.com/studio/publish/app-signing "Sign your app"
[4]: https://developer.android.com/guide/app-bundle "About Android App Bundles"
