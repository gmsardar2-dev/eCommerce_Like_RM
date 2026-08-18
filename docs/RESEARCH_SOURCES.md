# External Reference Notes

The following official documentation was consulted while preparing the deployment and Android release materials.

| Source | Verified point used in this project |
|---|---|
| [NGINX Reverse Proxy](https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/) | `proxy_pass` forwards requests to an HTTP application server, and `proxy_set_header` can preserve the host and client address context. |
| [PM2 Quick Start](https://pm2.keymetrics.io/docs/usage/quick-start/) | PM2 documents application start, reload, status, logs, and ecosystem configuration. |
| [PM2 Startup Script](https://pm2.keymetrics.io/docs/usage/startup/) | `pm2 startup` generates a startup integration and `pm2 save` preserves the managed process list for reboot. |
| [Certbot Nginx instructions](https://certbot.eff.org/instructions?ws=nginx&os=ubuntufocal) | Nginx-based certificate issuance normally requires a publicly reachable HTTP site on port 80. |
| [Google Play Target API Requirement](https://developer.android.com/google/play/requirements/target-sdk) | From 31 August 2026, new apps and updates submitted to Google Play must target Android 16 / API 36 or higher. |
| [Android WebView guide](https://developer.android.com/develop/ui/views/layout/webapps/webview) | WebView needs Internet permission and explicit JavaScript enablement for JavaScript-dependent web apps; JavaScript bridges require caution. |
| [Android app signing](https://developer.android.com/studio/publish/app-signing) | APKs must be signed before installation or updating, and AAB submission uses an upload key with Play App Signing. |
| [Android App Bundles](https://developer.android.com/guide/app-bundle) | New Google Play applications publish in Android App Bundle format and Google serves optimized APKs from the bundle. |
| [Android sdkmanager](https://developer.android.com/tools/sdkmanager) | The command-line tools package provides `sdkmanager`, which installs packages such as `platforms;android-36` and `build-tools;36.x.x`. |
| [Set up Android 16 SDK](https://developer.android.com/about/versions/16/setup-sdk) | Android 16 uses `compileSdk = 36` and `targetSdk = 36`, and Android Gradle Plugin 8.9.0-rc01 or later is required. |
