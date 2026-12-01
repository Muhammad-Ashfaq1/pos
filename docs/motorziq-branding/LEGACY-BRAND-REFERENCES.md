# Legacy brand references

This inventory records the original checkout. For the subsequent owner decision, protected-asset verification and public website changes, see the [approval](FINAL-LOGO-APPROVAL.md), [asset report](PHASE-02-REPORT.md) and [website report](PHASE-03-REPORT.md).

Use this register when reviewing remaining search results after a future presentation change. Paths and line numbers refer to commit `57acb42eb7fa67aa687c0f3161be027827404618`. The searchable terms below include old labels that should intentionally survive.

| Boundary | Existing paths and identity | Reason to retain or gate |
|---|---|---|
| Runtime application identity | `.env.example:1`, `config/app.php:16`, `config/session.php:132`, `config/cache.php:115`, `config/database.php:152`, `config/logging.php:79`, `config/mail.php:109` | APP_NAME can determine session cookie, cache/Redis prefixes, sender and logging identity. An old environment value will also override a new config fallback. Use separate presentation data. Keep real environments, APP_URL, SMTP identities, VITE_APP_NAME and deploy settings outside the change. |
| Mobile install and API continuity | Android Gradle namespace/applicationId, MainActivity package and directory; iOS Runner/RunnerTests bundle IDs and CFBundleName; `mobile-app/pubspec.yaml`; `mobile-app/lib/core/api/api_config.dart`; `mobile-app/lib/core/auth/auth_session.dart` | Keep com.autoserve.pos_mobile, com.autoserve.posMobile, test bundle IDs, pos_mobile, imports, customer_token, API_BASE_URL, device names and the API prefix. Only launcher display labels and approved artwork enter the plan. |
| Public and browser contracts | `routes/web.php`, `public/sw.js`, `resources/views/layouts/partials/pwa-head.blade.php`, `public/assets/css/public-landing.css`, `public/assets/js/config.js`, `public/assets/js/main.js` | Keep /manifest.webmanifest, /sw.js, offline URL, manifest ID/start/scope, pos-static cache naming, occ-/pos- CSS tokens, JS selectors, browser storage keys and data-template attributes. The worker comment can remain as historical terminology. |
| Artwork aliases and historical emails | `public/assets/img/logo/autoserve.svg`, `public/assets/img/logo/occ.png`, `mobile-app/assets/brand/autoserve.svg` | Preserve old paths. Keep historical email raster bytes intact so opening an already-delivered message cannot silently replace its branding. New mail/social references may use approved siblings. |
| Merchant identity and output | Tenant display-name/logo/tagline/color methods, shop settings UI, order PDF/print, invoice emails, reports, demo fixtures | Shop data is customer-owned, including names that coincidentally resemble platform branding. Treat legal names, addresses, uploaded logos, historical records and financial content as data. Keep invoice exports/rendering stable. |
| Legal/business identity and contacts | Homepage testimonial quotes, copyright line, mock address, sales/support placeholders, obtainsolutions domains in config, docs, fixtures and CI | Product identity does not supply a legal owner or verified mailbox. Directory/host names and test identities are independent of the public wordmark. Preserve quotations until their owner authorizes edits. |
| Shipped reference and upstream design | `resources/views/vuexy-template/`, `public/assets/vendor/`, `public/assets/img/branding/`, `public/assets/img/icons/brands/`, `public/assets/img/icons/payments/`, `public/assets/img/front-pages/branding/` | Retain Vuexy, framework, PixInvent, ThemeSelection and third-party attribution. Bundled publisher/sample logos, dependency namespaces, CSS comments and Laravel skeleton metadata in composer.json are provenance. The local welcome template and template-demo JS/JSON have separate identities. |
| Evidence and tooling | `docs/automotive-audit/`, `docs/automotive-implementation/`, `docs/Customer-Portal-Developer-Assignment.pdf`, `docs/generate-customer-portal-assignment-pdf.php`, `tests/run-isolated.py` | Historical names preserve context. The autoserve-test- temporary directory prefix is internal. Keep merchant fixture keys, deployment paths, repository name, branch names, package manifests/locks and library notices. |
| Operational vocabulary | Employee POS, oil-change services, default product types, dashboard titles, examples and locale dictionaries | “POS”, “oil change”, “garage” and “Customer Portal” remain useful functional terms. The offline POS tile, Oil Change POS application fallback and OCC product guide are separate platform-label cases in the tracker. |

## Source-line index

Each entry identifies its baseline file and all lines for the indicated term family. Counts include repeated matches on the same line. Term families may overlap. Vendor and reference-only subtrees are accounted for by directory in the audit. The search covers UTF-8 tracked text. The tracker additionally covers computed labels, app.name consumers, placeholders and raster assets that cannot be identified by this index alone.

### AutoServe

96 matches in 33 files. Line numbers refer to the baseline revision.

| Existing path | Lines | Treatment |
|---|---|---|
| [.env.example](../../.env.example) | 1 | Review exact fields in tracker |
| [docs/automotive-audit/01-executive-summary.md](../../docs/automotive-audit/01-executive-summary.md) | 3 | Historical evidence |
| [docs/automotive-audit/03-market-competitor-analysis.md](../../docs/automotive-audit/03-market-competitor-analysis.md) | 3 | Historical evidence |
| [docs/automotive-audit/08-growth-and-pricing.md](../../docs/automotive-audit/08-growth-and-pricing.md) | 15 | Historical evidence |
| [docs/automotive-audit/README.md](../../docs/automotive-audit/README.md) | 1 | Historical evidence |
| [docs/customer-portal.md](../../docs/customer-portal.md) | 100 | Review exact fields in tracker |
| [mobile-app/AGENTS.md](../../mobile-app/AGENTS.md) | 1, 14, 67–69 | Review exact fields in tracker |
| [mobile-app/README.md](../../mobile-app/README.md) | 1, 3 | Review exact fields in tracker |
| [mobile-app/android/app/build.gradle.kts](../../mobile-app/android/app/build.gradle.kts) | 8, 18 | Keep implementation identifier or historical reference |
| [mobile-app/android/app/src/main/AndroidManifest.xml](../../mobile-app/android/app/src/main/AndroidManifest.xml) | 4 | Review exact fields in tracker |
| [mobile-app/android/app/src/main/kotlin/com/autoserve/pos_mobile/MainActivity.kt](../../mobile-app/android/app/src/main/kotlin/com/autoserve/pos_mobile/MainActivity.kt) | 1 | Keep implementation identifier or historical reference |
| [mobile-app/docs/ARCHITECTURE.md](../../mobile-app/docs/ARCHITECTURE.md) | 82–83 | Keep implementation identifier or historical reference |
| [mobile-app/docs/SETUP.md](../../mobile-app/docs/SETUP.md) | 1, 197 | Review exact fields in tracker |
| [mobile-app/ios/Runner.xcodeproj/project.pbxproj](../../mobile-app/ios/Runner.xcodeproj/project.pbxproj) | 386, 402, 419, 434, 566, 589 | Keep implementation identifier or historical reference |
| [mobile-app/ios/Runner/Info.plist](../../mobile-app/ios/Runner/Info.plist) | 10 | Review exact fields in tracker |
| [mobile-app/lib/app/app.dart](../../mobile-app/lib/app/app.dart) | 15 | Review exact fields in tracker |
| [mobile-app/lib/core/widgets/app_logo.dart](../../mobile-app/lib/core/widgets/app_logo.dart) | 29, 35 | Review exact fields in tracker |
| [mobile-app/pubspec.yaml](../../mobile-app/pubspec.yaml) | 2, 27 | Review exact fields in tracker |
| [mobile-app/tooling/env.ps1](../../mobile-app/tooling/env.ps1) | 1 | Review exact fields in tracker |
| [mobile-app/tooling/generate-icons.sh](../../mobile-app/tooling/generate-icons.sh) | 2, 7, 27, 86 | Review exact fields in tracker |
| [mobile-app/tooling/render-app-icon.swift](../../mobile-app/tooling/render-app-icon.swift) | 5 | Review exact fields in tracker |
| [mobile-app/web/index.html](../../mobile-app/web/index.html) | 21, 26, 32 | Review exact fields in tracker |
| [mobile-app/web/manifest.json](../../mobile-app/web/manifest.json) | 2–3, 8 | Review exact fields in tracker |
| [public/assets/pwa/manifest.json](../../public/assets/pwa/manifest.json) | 3–5 | Review exact fields in tracker |
| [public/offline.html](../../public/offline.html) | 6 | Review exact fields in tracker |
| [resources/views/customer/reset.blade.php](../../resources/views/customer/reset.blade.php) | 15 | Review exact fields in tracker |
| [resources/views/layouts/partials/brand-logo.blade.php](../../resources/views/layouts/partials/brand-logo.blade.php) | 1 | Review exact fields in tracker |
| [resources/views/layouts/partials/footer.blade.php](../../resources/views/layouts/partials/footer.blade.php) | 6 | Review exact fields in tracker |
| [resources/views/layouts/partials/shop-brand.blade.php](../../resources/views/layouts/partials/shop-brand.blade.php) | 3 | Review exact fields in tracker |
| [resources/views/layouts/partials/sidebar.blade.php](../../resources/views/layouts/partials/sidebar.blade.php) | 460 | Review exact fields in tracker |
| [resources/views/layouts/public.blade.php](../../resources/views/layouts/public.blade.php) | 14, 17, 24–25, 29–30 | Review exact fields in tracker |
| [resources/views/public/home.blade.php](../../resources/views/public/home.blade.php) | 3–4, 9–12, 14, 25, 73, 95, 219, 223, 300, 347, 390, 392, 400, 525, 545, 593, 688, 735, 744, 751, 795, 870, 875, 917–918, 927 | Review exact fields in tracker |
| [tests/run-isolated.py](../../tests/run-isolated.py) | 11 | Keep implementation identifier or historical reference |

### OCC / old positioning

102 matches in 9 files. Line numbers refer to the baseline revision.

| Existing path | Lines | Treatment |
|---|---|---|
| [docs/landing-page.md](../../docs/landing-page.md) | 3, 50, 63, 110, 112–114 | Review exact fields in tracker |
| [public/assets/css/public-landing.css](../../public/assets/css/public-landing.css) | 2–16, 24, 36, 73, 80, 94, 111, 120, 159, 176–177, 269, 286, 309, 311, 331, 357, 380, 394, 434, 446, 448, 490, 496, 524, 544–545, 558, 577, 597, 606, 723, 726, 731, 738, 814, 879, 896, 923, 967, 979, 1039, 1097, 1116, 1132, 1184–1186, 1190, 1196, 1216, 1327 | Keep implementation identifier or historical reference |
| [public/sw.js](../../public/sw.js) | 2 | Review exact fields in tracker |
| [resources/views/emails/layout.blade.php](../../resources/views/emails/layout.blade.php) | 132 | Review exact fields in tracker |
| [resources/views/layouts/app.blade.php](../../resources/views/layouts/app.blade.php) | 143 | Review exact fields in tracker |
| [resources/views/layouts/partials/brand-logo.blade.php](../../resources/views/layouts/partials/brand-logo.blade.php) | 1 | Review exact fields in tracker |
| [resources/views/layouts/partials/navbar.blade.php](../../resources/views/layouts/partials/navbar.blade.php) | 6–7 | Review exact fields in tracker |
| [resources/views/layouts/public.blade.php](../../resources/views/layouts/public.blade.php) | 15, 17, 24, 27, 29, 31 | Review exact fields in tracker |
| [resources/views/public/home.blade.php](../../resources/views/public/home.blade.php) | 5, 26, 871, 944, 956–957 | Review exact fields in tracker |

### template / design source

42 matches in 18 files. Line numbers refer to the baseline revision.

| Existing path | Lines | Treatment |
|---|---|---|
| [README.md](../../README.md) | 13 | Keep provenance, template demo content or third-party sample data |
| [app/Models/Tenant.php](../../app/Models/Tenant.php) | 73 | Keep provenance, template demo content or third-party sample data |
| [docs/README.md](../../docs/README.md) | 10, 30–31 | Keep provenance, template demo content or third-party sample data |
| [docs/architecture.md](../../docs/architecture.md) | 12, 241 | Keep provenance, template demo content or third-party sample data |
| [docs/automotive-audit/02-current-system-audit.md](../../docs/automotive-audit/02-current-system-audit.md) | 3 | Historical evidence |
| [docs/dashboards.md](../../docs/dashboards.md) | 19 | Keep provenance, template demo content or third-party sample data |
| [docs/landing-page.md](../../docs/landing-page.md) | 48, 95 | Keep provenance, template demo content or third-party sample data |
| [docs/pos-listing.md](../../docs/pos-listing.md) | 119, 141, 212 | Keep provenance, template demo content or third-party sample data |
| [docs/ui-kit.md](../../docs/ui-kit.md) | 3, 7, 13–14, 26, 104, 160 | Keep provenance, template demo content or third-party sample data |
| [public/assets/css/customer-portal.css](../../public/assets/css/customer-portal.css) | 1, 135 | Keep provenance, template demo content or third-party sample data |
| [public/assets/css/pos-listing.css](../../public/assets/css/pos-listing.css) | 22, 182, 672 | Keep provenance, template demo content or third-party sample data |
| [public/assets/css/pos-navbar.css](../../public/assets/css/pos-navbar.css) | 4, 90 | Keep provenance, template demo content or third-party sample data |
| [public/assets/css/pos-themes.css](../../public/assets/css/pos-themes.css) | 12, 1243, 1246, 2990, 2995 | Keep provenance, template demo content or third-party sample data |
| [public/assets/js/extended-ui-sweetalert2.js](../../public/assets/js/extended-ui-sweetalert2.js) | 88 | Keep provenance, template demo content or third-party sample data |
| [public/assets/js/pos-theme-bridge.js](../../public/assets/js/pos-theme-bridge.js) | 2 | Keep provenance, template demo content or third-party sample data |
| [public/assets/json/app-ecommerce-reviews.json](../../public/assets/json/app-ecommerce-reviews.json) | 1353 | Keep provenance, template demo content or third-party sample data |
| [public/assets/json/ecommerce-customer-all.json](../../public/assets/json/ecommerce-customer-all.json) | 799 | Keep provenance, template demo content or third-party sample data |
| [resources/views/customer/partials/sidebar.blade.php](../../resources/views/customer/partials/sidebar.blade.php) | 1 | Keep provenance, template demo content or third-party sample data |

### operator / host

49 matches in 15 files. Line numbers refer to the baseline revision.

| Existing path | Lines | Treatment |
|---|---|---|
| [.env.example](../../.env.example) | 76, 78, 81, 83–85, 100, 103, 105, 107–108 | Keep mailbox, fixture, publisher or deployment identity |
| [.github/workflows/deploy.yml](../../.github/workflows/deploy.yml) | 67, 75, 103–104 | Keep mailbox, fixture, publisher or deployment identity |
| [app/Console/Commands/SeedAlRuknAlThakiDemo.php](../../app/Console/Commands/SeedAlRuknAlThakiDemo.php) | 20, 25 | Keep mailbox, fixture, publisher or deployment identity |
| [config/mail.php](../../config/mail.php) | 108, 125–128 | Keep mailbox, fixture, publisher or deployment identity |
| [database/seeders/ApprovedShopSeeder.php](../../database/seeders/ApprovedShopSeeder.php) | 60, 62, 143 | Keep mailbox, fixture, publisher or deployment identity |
| [database/seeders/CustomerPortalDemoSeeder.php](../../database/seeders/CustomerPortalDemoSeeder.php) | 31, 33, 35 | Keep mailbox, fixture, publisher or deployment identity |
| [database/seeders/SalesDocumentsDemoSeeder.php](../../database/seeders/SalesDocumentsDemoSeeder.php) | 211 | Keep mailbox, fixture, publisher or deployment identity |
| [database/seeders/TenantCatalogSeeder.php](../../database/seeders/TenantCatalogSeeder.php) | 161–167 | Keep mailbox, fixture, publisher or deployment identity |
| [database/seeders/TenantEmployeeSeeder.php](../../database/seeders/TenantEmployeeSeeder.php) | 23 | Keep mailbox, fixture, publisher or deployment identity |
| [database/seeders/TenantRoleUserSeeder.php](../../database/seeders/TenantRoleUserSeeder.php) | 29 | Keep mailbox, fixture, publisher or deployment identity |
| [docs/automotive-audit/10-evidence-and-test-log.md](../../docs/automotive-audit/10-evidence-and-test-log.md) | 71 | Historical evidence |
| [docs/customer-portal.md](../../docs/customer-portal.md) | 85–87 | Keep mailbox, fixture, publisher or deployment identity |
| [mobile-app/README.md](../../mobile-app/README.md) | 53 | Keep mailbox, fixture, publisher or deployment identity |
| [mobile-app/docs/SETUP.md](../../mobile-app/docs/SETUP.md) | 180–182 | Keep mailbox, fixture, publisher or deployment identity |
| [mobile-app/test/widget_test.dart](../../mobile-app/test/widget_test.dart) | 10, 41, 118 | Keep mailbox, fixture, publisher or deployment identity |

### CSS legacy prefix

79 matches in 2 files. Line numbers refer to the baseline revision.

| Existing path | Lines | Treatment |
|---|---|---|
| [docs/landing-page.md](../../docs/landing-page.md) | 112–114 | Keep selector/token spelling |
| [public/assets/css/public-landing.css](../../public/assets/css/public-landing.css) | 2–16, 24, 36, 73, 80, 94, 111, 120, 159, 176–177, 269, 286, 309, 311, 331, 357, 380, 394, 434, 446, 448, 490, 496, 524, 544–545, 558, 577, 597, 606, 723, 726, 731, 738, 814, 879, 896, 923, 967, 979, 1039, 1097, 1116, 1132, 1184–1186, 1190, 1196, 1216, 1327 | Keep selector/token spelling |
