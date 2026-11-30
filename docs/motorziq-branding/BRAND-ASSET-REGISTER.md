# Brand asset register

All concept paths below are relative to this directory. The named SVG groups in each light horizontal lockup form the editable master. Each proof is self-contained; the symbol and wordmark paths can be edited in a vector editor.

| SVG file | Dimensions | Treatment and intended consumer | Concept A | Concept B | Concept C |
|---|---|---|---|---|---|
| horizontal-light.svg | 307 × 72 | Editable master, light web or print surface | [MZ](concepts/mz-monogram/horizontal-light.svg) | [Motion](concepts/motion/horizontal-light.svg) | [Engine](concepts/engine/horizontal-light.svg) |
| horizontal-dark.svg | 307 × 72 | Reverse color lockup for dark chrome | [MZ](concepts/mz-monogram/horizontal-dark.svg) | [Motion](concepts/motion/horizontal-dark.svg) | [Engine](concepts/engine/horizontal-dark.svg) |
| horizontal-black.svg | 307 × 72 | Positive one-color lockup | [MZ](concepts/mz-monogram/horizontal-black.svg) | [Motion](concepts/motion/horizontal-black.svg) | [Engine](concepts/engine/horizontal-black.svg) |
| horizontal-white.svg | 307 × 72 | Reverse one-color lockup | [MZ](concepts/mz-monogram/horizontal-white.svg) | [Motion](concepts/motion/horizontal-white.svg) | [Engine](concepts/engine/horizontal-white.svg) |
| symbol.svg | 72 × 72 | Editable standalone color symbol | [MZ](concepts/mz-monogram/symbol.svg) | [Motion](concepts/motion/symbol.svg) | [Engine](concepts/engine/symbol.svg) |
| symbol-dark.svg | 72 × 72 | Standalone symbol for dark ground | [MZ](concepts/mz-monogram/symbol-dark.svg) | [Motion](concepts/motion/symbol-dark.svg) | [Engine](concepts/engine/symbol-dark.svg) |
| symbol-black.svg | 72 × 72 | Black symbol for single-ink use | [MZ](concepts/mz-monogram/symbol-black.svg) | [Motion](concepts/motion/symbol-black.svg) | [Engine](concepts/engine/symbol-black.svg) |
| symbol-white.svg | 72 × 72 | White symbol for reverse use | [MZ](concepts/mz-monogram/symbol-white.svg) | [Motion](concepts/motion/symbol-white.svg) | [Engine](concepts/engine/symbol-white.svg) |
| app-icon.svg | 128 × 128 | Rounded launcher review artwork | [MZ](concepts/mz-monogram/app-icon.svg) | [Motion](concepts/motion/app-icon.svg) | [Engine](concepts/engine/app-icon.svg) |
| maskable.svg | 192 × 192 | Full-bleed square for a PWA mask crop | [MZ](concepts/mz-monogram/maskable.svg) | [Motion](concepts/motion/maskable.svg) | [Engine](concepts/engine/maskable.svg) |
| favicon.svg | 32 × 32 | Small icon specimen displayed at 16–64 px | [MZ](concepts/mz-monogram/favicon.svg) | [Motion](concepts/motion/favicon.svg) | [Engine](concepts/engine/favicon.svg) |

## Font files

Unmodified variable TTFs for local preview use. Each adjacent original notice is the SIL Open Font License 1.1. Hashes identify the exact distributed files.

| Local font | SHA-256 | Notice |
|---|---|---|
| [Sora.ttf](previews/fonts/Sora.ttf) | `84ff7096ae3ec6c8be47d906d1a0ba4de7f2ce78c615275c77301964a316e16c` | [License](previews/fonts/Sora-OFL.txt) |
| [Inter.ttf](previews/fonts/Inter.ttf) | `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031` | [License](previews/fonts/Inter-OFL.txt) |
| [NotoSansArabic.ttf](previews/fonts/NotoSansArabic.ttf) | `63111b5b2e074dd48cc67692e0a2726d86ee94c1c37fe8598257b7b4e87e869e` | [License](previews/fonts/NotoSansArabic-OFL.txt) |

## Preview and presentation files

The [preview HTML](previews/brand-preview.html) loads [specimen CSS](previews/preview.css), [scoped tokens](../../public/assets/css/motorziq-brand.css), the local fonts and relative SVG paths. The [preview guide](BRAND-PREVIEW-GUIDE.md) lists all four PNG screenshots and their dimensions. Laravel has an independent [presentation config](../../config/branding.php). Selected production paths are reserved and documented in the [generation plan](ASSET-GENERATION-PLAN.md).
