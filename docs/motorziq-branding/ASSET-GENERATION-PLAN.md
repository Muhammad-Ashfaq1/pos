# Selected-asset generation plan

**Entry condition:** the owner selects A, B or C and approves the final geometry and wordmark. Keep the approved master revision and hashes with the output manifest. The paths below are future destinations.

## Masters and consumers

1. Stage the selected symbol, lockup and dark/reverse variants in an isolated output directory. Use the standalone vector for `public/assets/img/logo/motorziq.svg` and its Flutter counterpart `mobile-app/assets/brand/motorziq.svg`; this works for consumers that already render the name separately. Keep the complete outlined lockup as a separate source for brand materials.
2. For Blade, adapt the platform `brand-logo` include only after approval. The `shop-brand` partial must still choose an uploaded shop mark and merchant name, tagline and colors using its existing precedence. For Flutter, place the new asset beside the old one, declare it in pubspec, and adjust the path in AppLogo. Compare splash/login/home and compact layouts before changing the shared widget.
3. Review `mobile-app/tooling/generate-icons.sh` before running it. It currently reads the AutoServe master, writes to active destinations and copies into the historical Flutter asset. Prepare a staging-output version first. Its Swift renderer creates an opaque white canvas with 12% ordinary or 22% maskable padding per edge. Use the approved background and a single padding step. An already inset proof fed to that renderer would acquire a second margin. The docs-only proof icons are composition guides.
4. Render from approved vector at 1024 px or larger, then downsample per target. Compare small icons on real surfaces, check transparent corners only where intended, and test a circular and rounded-square mask. Keep critical artwork inside the centered circle of radius 40% of the maskable canvas width. [W3C maskable safe zone](https://www.w3.org/TR/appmanifest/#icon-masks)
5. Compare the staged manifest with existing filenames and dimensions, test local installs and upgrades, and review old asset hashes before publication. Continue using the historical OCC PNG for archived email references. Historical document regeneration stays on its current rendering path.

## Output manifest

The Phase 1 tracker lists each individual destination filename and measured size. Preserve file names, manifests, install IDs, density designations and asset-catalog metadata. [Detailed path inventory](BRANDING-TRACKER.md)

| Destination | Format and size in pixels | Export notes |
|---|---|---|
| `public/assets/img/favicon/` and `public/favicon.ico` | favicon-32.png 32; favicon.png 64; apple-touch-icon.png 180; favicon.ico with 32 px entry | Existing Python ICO writer handles asset favicon. Explicitly populate and decode the root ICO, currently empty. |
| `public/assets/img/pwa/` | icon-192.png 192; icon-512.png 512; icon-maskable-512.png 512; apple-touch-icon.png 180 | Maskable gets full-bleed background. Preserve webmanifest ID, scope, start URL, service-worker registration/cache names and URLs. |
| `mobile-app/assets/brand/` | New SVG; icon-512.png and icon-maskable-512.png at 512 | Keep historical SVG bytes and asset key. |
| `mobile-app/android/app/src/main/res/mipmap-*/ic_launcher.png` | mdpi 48; hdpi 72; xhdpi 96; xxhdpi 144; xxxhdpi 192 | Verify icon label and upgrade using the existing application ID. |
| `mobile-app/ios/Runner/Assets.xcassets/AppIcon.appiconset/` | 20 pt × 1/2/3; 29 pt × 1/2/3; 40 pt × 1/2/3; 60 pt × 2/3; 76 pt × 1/2; 83.5 pt × 2; 1024 pt × 1 | Emit opaque PNGs to existing slots; validate dimensions against Contents.json. |
| `mobile-app/ios/Runner/Assets.xcassets/LaunchImage.imageset/` | LaunchImage.png 168; @2x 336; @3x 504 | Match the existing storyboard and existing bundle identifiers. |
| `mobile-app/web/` | favicon.png 32; icons/Icon-192.png and Icon-512.png; Icon-maskable-192.png and Icon-maskable-512.png at named sizes | Check Flutter web independently of Laravel PWA. |
| `public/assets/img/logo/motorziq-email.png` | Proposed 144 × 144 PNG to display at 36 × 36 | Export the symbol for a small inline header; check a synthetic message with images enabled and disabled. Preserve merchant image precedence and mailed legacy URLs. |
| `public/assets/img/logo/motorziq-social.png` | Proposed 1200 × 630 PNG | Compose the full lockup with generous margins and verify the card at thumbnail size. Preview Open Graph and social metadata locally. |

No migration, mail change, environment edit, DNS update, cache purge or deployment is part of asset generation.
