# Generating the approved Motorziq assets

Start with the eleven SVGs in `public/assets/img/logo/motorziq*.svg`. The owner-approved source copies live under `docs/motorziq-branding/concepts/mz-monogram/`. The symbol and horizontal lockups have separate light, dark, black and white files. Three additional masters define the small favicon, rounded launcher and full-bleed maskable compositions. [Production inventory with file hashes](BRAND-ASSET-REGISTER.md#production-inventory)

## Reproduce an export

From the repository root on macOS, use the existing Bash entry point. It calls Python 3 with Pillow and compiles the AppKit SVG renderer with the local Swift compiler. The social card uses the distributed Inter and Sora font files. The validated export used Pillow 12.3.0. Byte comparison across machines requires matching renderers and font files.

```sh
stage=$(mktemp -d)
bash mobile-app/tooling/generate-icons.sh --output-root "$stage"
```

The staged tree mirrors repository-relative destination paths. Compare it with the inventory before copying anything. Running the command without `--output-root` writes the 44 derived assets into the checkout. The generator only reads the approved masters. Its destination list excludes the old AutoServe SVGs and OCC PNG, the eleven approved source masters, B/C alternatives and platform identifier files.

| Source | Consumer and export |
|---|---|
| Rounded launcher | RGBA Android launchers, ordinary PWA and Flutter web icons, iOS launch images and the Flutter 512 px asset. For iOS app slots and both Apple touch icons, composite over Midnight Navy and emit RGB. |
| Maskable master | Render full bleed at 1536 px before downsampling. The master already supplies the safe inset. Serve the resulting opaque PNGs at the existing PWA and Flutter filenames. |
| Favicon master | Export 32 and 64 px PNGs and both ICO files. Each ICO contains 16, 32 and 48 px entries. |
| Light symbol | Transparent 144 px email image for display at 36 px. The existing transaction mail template retains its original image reference. |
| Dark horizontal lockup | Composite onto the 1200 × 630 social card with the approved tagline, category and parent attribution. |
| Light symbol and both horizontal lockups | Exact SVG copies under the Flutter bundle’s `assets/brand/` keys. AppLogo chooses the dark or light horizontal file. |

The generator reads the existing iOS catalog entries for dimensions and scale. Android outputs target the five existing density folders. The register identifies every filename, dimension, format and checksum. The public manifest and launcher catalogs continue to reference those paths. [Final validation](PHASE-02-REPORT.md)
