# Phase 2 · Final approved identity

On 30 November 2026 the owner selected Concept A. The eleven SVG masters, 44 derived files, scoped color and type tokens, Laravel asset paths and Flutter brand bundle are ready in the checkout. The other two concepts are archived at their original paths. [Approval](FINAL-LOGO-APPROVAL.md) · [Print proof](previews/final-proof.pdf) · [Browsable proof with source links](previews/final-proof.html)

| Check | Observed result |
|---|---|
| Artwork and SVG validity | All eleven masters parsed as XML and matched their Concept A files byte for byte. Each horizontal master contains eight outlined letter paths. Black and white versions each use a single ink. The three Flutter vectors match their web masters. |
| Repeat export | A second export in a separate temporary tree matched all 44 derived files byte for byte. These comprise 39 PNGs, two ICOs and three SVG copies. |
| PNG dimensions and transparency | Decoded every PNG. Legacy destination sizes match the original files. Both Apple touch icons are 180 px. All 15 iOS app PNGs, the Apple touch icons, maskable images and the 1200 × 630 social card are opaque RGB. Rounded launchers, iOS launch images, favicons and the 144 × 144 email mark have transparent and fully opaque pixels. |
| Mask crop | Across all four maskable exports the furthest foreground pixel with a channel difference over 16 from navy was 32.98–33.18% of image width from center, inside the 40% safe radius. The proof also shows a circular crop. |
| Favicons and contrast | Both ICOs decode at 16, 32 and 48 px. At each size, blue, white and cyan pixels survive. The initials are easier to distinguish at 24 px and above. White on Electric Blue measures 5.17:1, White on Midnight Navy 19.14:1 and Cyan on Midnight Navy 10.59:1. Blue on Navy measures 3.70:1 for the graphic. Use the single-ink file for one-color reproduction. |
| Brand proof and Arabic | Local Chromium loaded all 55 linked production files without a broken image or console error and printed a four-page PDF. The landing page rendered موتورزيك with the bundled Noto Sans Arabic at both screenshot widths. |
| Flutter | Offline dependency resolution succeeded. Three existing tests and an extra asset smoke test passed. Flutter loaded the old and new asset keys, rendered the two horizontal 307 × 72 vectors and exposed the Motorziq semantics label in compact and dark configurations. |
| Presentation boundaries | PHP lint passed for the dedicated brand config. Git comparison found no changes to routes, business code, auth, payment logic, invoice and email templates, database files or deployment. Native identifiers, the API config, dependency locks and service worker script retain their baseline contents. |

## Historical source verification

Each SHA-256 below also matched the contents read directly from Git at the opening revision.

| Preserved path | SHA-256 |
|---|---|
| `public/assets/img/logo/autoserve.svg` | `12414b14611c39bea4b9464b205a8ba93a7247b5665e9070dcacbbee8f2f9aaf` |
| `mobile-app/assets/brand/autoserve.svg` | `12414b14611c39bea4b9464b205a8ba93a7247b5665e9070dcacbbee8f2f9aaf` |
| `public/assets/img/logo/occ.png` | `9a7a8a628afff56e64f7e79ad8d6d488c409af9d5fc054bf37ddb347c4191571` |

The identity is approved. Device installation and upgrade, third-party social crawler caches and actual mail-client rendering have no test result in this handoff. [Phase 3 results and screenshots](PHASE-03-REPORT.md)
