# Motorziq design tokens

The public landing page and original identity preview opt into the same `.motorziq-brand` scope. The public stylesheet loads the three licensed families locally. Laravel presentation configuration supplies the approved strings, six colors and final asset paths. [Token stylesheet](../../public/assets/css/motorziq-brand.css) · [Laravel presentation configuration](../../config/branding.php)

| Token suffix after `--motorziq-` | Value | Intended use |
|---|---|---|
| navy | `#080F1E` | Headings, ink, dark grounds |
| primary | `#2563EB` | Primary action, links and secondary action outlines on light surfaces |
| accent | `#22D3EE` | Limited symbol detail or active indicator on a dark ground |
| slate | `#64748B` | Secondary text on white or Cloud White |
| background | `#F8FAFC` | Light review canvas |
| white | `#FFFFFF` | Cards, inverse text and primary button labels |
| action-hover | 78% Electric Blue mixed with Midnight Navy | Hover and focused action fill |
| supporting-ink | 65% Slate Gray mixed with Midnight Navy | Supporting text on light surfaces |
| divider | 23% Slate Gray mixed with Pure White | Quiet section and navigation rules |
| font-heading | Sora, system-ui, sans-serif | Platform display headings |
| font-body | Inter, system-ui, sans-serif | Interface labels, inputs, supporting copy |
| font-arabic | Noto Sans Arabic, Geeza Pro, Tahoma, sans-serif | Arabic brand specimen |

## Measured color contrast

Ratios use linearized sRGB relative luminance, rounded here to two decimals. Normal text requires 4.5:1 and large text 3:1 under WCAG AA. [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

| Foreground / background | Ratio | Use |
|---|---:|---|
| White / Electric Blue | 5.17:1 | Primary button text |
| Electric Blue / Cloud White | 4.94:1 | Links and secondary actions |
| Navy / White or Cloud White | 19.14:1 / 18.29:1 | Body text and headings |
| Slate / White or Cloud White | 4.76:1 / 4.55:1 | Secondary text at full opacity |
| Cyan / Navy | 10.59:1 | Dark-surface accent |
| Electric Blue / Navy | 3.70:1 | Graphic detail. Use white or Cloud White for normal-size text. |
| Slate / Navy | 4.02:1 | Use lighter text for small labels. |
| Cyan / White or Cloud White | 1.81:1 / 1.73:1 | Decorative detail only. A text label, shape or outline must carry meaning. |

The controls in the preview are visual specimens. Active UI patterns still own their focus states, merchant color overrides, validation, order states and payment semantics. Application-wide typography and semantic palette changes require a separate UI review.

## Local fonts

The three original variable TTFs and their complete SIL Open Font License 1.1 notices are bundled under `previews/fonts/`. The preview declares them with local relative URLs. Keep the corresponding notice with every redistributed font binary. Live typography samples exercise the fonts; the logo SVGs contain only paths. [Sora source](https://github.com/google/fonts/tree/main/ofl/sora) · [Inter source](https://github.com/google/fonts/tree/main/ofl/inter) · [Noto Sans Arabic source](https://github.com/google/fonts/tree/main/ofl/notosansarabic)
