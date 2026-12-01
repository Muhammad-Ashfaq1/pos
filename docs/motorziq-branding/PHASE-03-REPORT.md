# Phase 3 · Public website rebranding

**Local handoff · 1 December 2026.** The public homepage presents Motorziq as the Automotive Business OS from Obtain Solutions. The header and footer use the approved outlined wordmark. The hero uses the approved tagline, MZ monogram and Arabic name. Canonical and sharing URLs continue to follow the current request on `pos.obtainsolutions.com`. The planned domain appears only in brand documentation and presentation configuration. [Owner approval](FINAL-LOGO-APPROVAL.md) · [Final brand proof](previews/final-proof.pdf)

## Before and after

These are Chromium screenshots of the actual Laravel guest route rendered locally with an isolated app environment. Both captures used the operational hostname as the test origin and loaded assets from the checkout. External requests were blocked, including the original page’s remote font request. The final page loads all three brand fonts locally.

| Viewport | Original AutoServe page | Final Motorziq page |
|---|---|---|
| Desktop · 1440 × 940 | [Before](previews/homepage-before-desktop.png) | [After](previews/homepage-after-desktop.png) |
| Phone · 390 × 844 | [Before](previews/homepage-before-mobile.png) | [After](previews/homepage-after-mobile.png) |

## Content and behavior

The homepage now describes POS billing, catalog and stock, customer and vehicle records, shop registration and team roles. These statements follow the repository’s [capability register](../automotive-audit/04-feature-gap-matrix.md) and [source evidence](../automotive-audit/10-evidence-and-test-log.md). The seven business types describe audiences. The page makes no promises about specialist tyre, battery or fleet workflows.

The public pricing section retains **Starter Shop**, **Business Growth** and **Enterprise Network**, each with **Contact Us** for final pricing. The existing registration, login and demo routes remain the calls to action. Placeholder email destinations now give way to the existing demo form. The previous promotional counters, unverified quotes and popularity claim were removed. The footer uses the approved parent-company attribution. No replacement email addresses, testimonials or legal copyright holder were inferred.

The public web manifest displays Motorziq. On other Blade layouts, the shared install partial still uses its existing defaults. On Flutter, the scope covers artwork and the shared logo on splash, login and compact home. Native install labels, Flutter web display labels and transaction mail templates retain their original presentation.

## Validation results

| Check | Actual result |
|---|---|
| Guest response and SEO | The original and final guest route returned HTTP 200. The final title is “Motorziq \| Automotive Business OS”. The operational canonical resolved correctly. Open Graph and Twitter share the new 1200 × 630 image. All three JSON-LD blocks parsed, and all five FAQ questions and answers matched the visible page. |
| Responsive layout | Tested widths of 320, 390, 768, 1024, 1280 and 1440 px. A tablet overflow found during review was fixed and rerun. At all six final widths the document width equaled the viewport width, all images loaded and every in-page link had a target. Chromium reported zero final console errors. |
| Controls and fonts | Confirmed responsive menu opening and closing in collapsed layouts. Confirmed the demo modal opened and closed and the FAQ expanded on desktop and phone. Chromium selected the custom Noto Sans Arabic face for موتورزيك. |
| Demo request and pricing | A targeted isolated Laravel test passed 24 assertions. It covered guest rendering, pricing labels, auth URLs, an invalid request with displayed field errors, a valid request persisted to in-memory SQLite, the confirmation message, redirect to `#contact` and the manifest response. The form markup, including CSRF and field bindings, matches the opening revision byte for byte. |
| Install continuity | Compared the public manifest keys. Only name, short name, description and theme color changed. Existing icon references resolved. The registration script in the PWA partial is byte-identical to baseline. |
| Production assets | Eleven approved SVG masters matched the concept sources. All 44 derived files matched a second export byte for byte. Both historical SVGs and the OCC PNG matched their original SHA-256. All eight configured asset paths resolved. [Checksums and paths](BRAND-ASSET-REGISTER.md#production-inventory) · [Dimensions, opacity, mask and contrast results](PHASE-02-REPORT.md) |
| Flutter | Three existing tests and a focused Flutter render-and-bundle test passed. The latter used the real async clock for engine image decoding. It exercised compact and dark lockups, their accessibility label and old and new bundle keys. |
| Full Laravel suite | Ran the isolated suite on the original application sources at `57acb42` and on the rebranded checkout. Both runs had 62 tests, 339 assertions, five failures and one error. The same six tests were affected in both runs. |
| Scope | Git comparison of routes, auth, tenant and merchant views, POS, calculations, mail and invoice templates, schema, worker, dependency locks, package identifiers, API configuration and deployment files found no changes. |

The inherited Laravel results concern customer vehicle display, a guest redirect assertion that expects a redirect where the homepage already returns 200, two product setup expectations, and two shop settings tests including an undefined route. They remain unresolved. Physical-device installation and upgrade, live social crawlers and real email-client rendering were not exercised. The screenshots and checks above establish local results only.

## Git state

The branch is `removed-public-mail-test`. At the start of finalization, HEAD was `57acb42eb7fa67aa687c0f3161be027827404618`. The pre-existing branding configuration, scoped CSS and design documentation were untracked, and the tracked tree was clean. During the work an independent commit, `4bada711742241bf66bdcd501385a649480f2277`, recorded those earlier branding foundations. The file inventory below is relative to that handoff HEAD. This handoff is in the working tree. No commit, push or deployment was performed by this task.

## Changed files

The [production asset register](BRAND-ASSET-REGISTER.md#production-inventory) lists all 55 changed or added artwork files by exact path, format, dimensions and hash. These include the Android and iOS density and catalog files, splash images, Flutter copies, public web icons, email raster and social card. All remaining changes are listed below.

### Laravel and public web presentation

- [config/branding.php](../../config/branding.php)
- [public/assets/css/motorziq-brand.css](../../public/assets/css/motorziq-brand.css)
- [public/assets/css/public-landing.css](../../public/assets/css/public-landing.css)
- [public/assets/pwa/manifest.json](../../public/assets/pwa/manifest.json)
- [resources/views/layouts/partials/pwa-head.blade.php](../../resources/views/layouts/partials/pwa-head.blade.php)
- [resources/views/layouts/public.blade.php](../../resources/views/layouts/public.blade.php)
- [resources/views/public/home.blade.php](../../resources/views/public/home.blade.php)

### Asset generation and Flutter presentation

- [mobile-app/lib/app/theme/app_colors.dart](../../mobile-app/lib/app/theme/app_colors.dart)
- [mobile-app/lib/core/widgets/app_logo.dart](../../mobile-app/lib/core/widgets/app_logo.dart)
- [mobile-app/lib/features/auth/presentation/screens/splash_screen.dart](../../mobile-app/lib/features/auth/presentation/screens/splash_screen.dart)
- [mobile-app/pubspec.yaml](../../mobile-app/pubspec.yaml)
- [mobile-app/tooling/generate-icons.sh](../../mobile-app/tooling/generate-icons.sh)
- [mobile-app/tooling/render-app-icon.swift](../../mobile-app/tooling/render-app-icon.swift)
- [mobile-app/tooling/generate-icons.py](../../mobile-app/tooling/generate-icons.py)

### Local typefaces and licenses

- [public/assets/fonts/motorziq/Inter-OFL.txt](../../public/assets/fonts/motorziq/Inter-OFL.txt)
- [public/assets/fonts/motorziq/Inter.ttf](../../public/assets/fonts/motorziq/Inter.ttf)
- [public/assets/fonts/motorziq/NotoSansArabic-OFL.txt](../../public/assets/fonts/motorziq/NotoSansArabic-OFL.txt)
- [public/assets/fonts/motorziq/NotoSansArabic.ttf](../../public/assets/fonts/motorziq/NotoSansArabic.ttf)
- [public/assets/fonts/motorziq/Sora-OFL.txt](../../public/assets/fonts/motorziq/Sora-OFL.txt)
- [public/assets/fonts/motorziq/Sora.ttf](../../public/assets/fonts/motorziq/Sora.ttf)

### Approval, documentation and screenshots

- [docs/motorziq-branding/ASSET-GENERATION-PLAN.md](ASSET-GENERATION-PLAN.md)
- [docs/motorziq-branding/BRAND-ASSET-REGISTER.md](BRAND-ASSET-REGISTER.md)
- [docs/motorziq-branding/BRAND-AUDIT.md](BRAND-AUDIT.md)
- [docs/motorziq-branding/BRAND-GUIDELINES.md](BRAND-GUIDELINES.md)
- [docs/motorziq-branding/BRAND-PREVIEW-GUIDE.md](BRAND-PREVIEW-GUIDE.md)
- [docs/motorziq-branding/BRANDING-IMPLEMENTATION-PLAN.md](BRANDING-IMPLEMENTATION-PLAN.md)
- [docs/motorziq-branding/BRANDING-TRACKER.md](BRANDING-TRACKER.md)
- [docs/motorziq-branding/DESIGN-TOKENS.md](DESIGN-TOKENS.md)
- [docs/motorziq-branding/LEGACY-BRAND-REFERENCES.md](LEGACY-BRAND-REFERENCES.md)
- [docs/motorziq-branding/LOGO-CONCEPTS.md](LOGO-CONCEPTS.md)
- [docs/motorziq-branding/PHASE-02-REPORT.md](PHASE-02-REPORT.md)
- [docs/motorziq-branding/FINAL-LOGO-APPROVAL.md](FINAL-LOGO-APPROVAL.md)
- [docs/motorziq-branding/PHASE-03-REPORT.md](PHASE-03-REPORT.md)
- [docs/motorziq-branding/previews/final-proof.html](previews/final-proof.html)
- [docs/motorziq-branding/previews/final-proof.pdf](previews/final-proof.pdf)
- [docs/motorziq-branding/previews/homepage-after-desktop.png](previews/homepage-after-desktop.png)
- [docs/motorziq-branding/previews/homepage-after-mobile.png](previews/homepage-after-mobile.png)
- [docs/motorziq-branding/previews/homepage-before-desktop.png](previews/homepage-before-desktop.png)
- [docs/motorziq-branding/previews/homepage-before-mobile.png](previews/homepage-before-mobile.png)

At handoff, Git listed 94 file changes against the current HEAD, of which 63 were tracked modifications and 31 were new files.
