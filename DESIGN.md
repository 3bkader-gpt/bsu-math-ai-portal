---
name: Beni-Suef Math AI Portal
description: Official Academic Intelligence & Lecture Automation Portal for Department of Mathematics, Faculty of Education (General), Beni-Suef University
colors:
  primary: "#0F625B"
  primary-hover: "#0B4D48"
  accent-cyan: "#0D9488"
  accent-emerald: "#047857"
  accent-amber: "#B45309"
  accent-rose: "#BE123C"
  bg-page: "#F6F2E9"
  bg-surface: "#FFFFFF"
  bg-surface-elevated: "#EDE7DA"
  text-primary: "#0F1F1F"
  text-secondary: "#2B4242"
  text-muted: "#546B6B"
  border-subtle: "#DED3BF"
  border-prominent: "#C5B69C"
  dark-bg-page: "#11100E"
  dark-bg-surface: "#181613"
  dark-bg-surface-elevated: "#211E1A"
  dark-text-primary: "#F2EDE4"
  dark-text-secondary: "#C6BEB3"
  dark-border-subtle: "rgba(242, 237, 228, 0.08)"
typography:
  display:
    fontFamily: "Amiri, Cairo, Georgia, serif"
    fontSize: "32px"
    fontWeight: 800
    lineHeight: 1.2
  headline:
    fontFamily: "Cairo, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Cairo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
  math:
    fontFamily: "KaTeX_Main, KaTeX_Math, serif"
    fontSize: "1.15em"
    fontWeight: 400
rounded:
  sm: "8px"
  md: "8px"
  lg: "8px"
  xl: "14px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "12px 24px"
---

# Design System: Beni-Suef Math AI Portal

## Overview
A premier academic intelligence platform built for mathematics and computer science students at Beni-Suef University. The design marries strict mathematical rigor with an inviting, modern Egyptian university voice. Every surface is tuned for maximum readability, swift lecture comprehension, and distraction-free learning across desktop and mobile devices.

## Colors
The palette uses warm editorial paper and deep ink surfaces across four themes (Boys/Girls × Light/Dark), complemented by crisp mathematical status accents.
The front matter lists the default light palette and selected dark overrides. The HTML attributes `data-persona` and `data-mode` select the full palette in [globals.css](frontend/src/app/globals.css). Use `--accent-fg` for text on primary buttons.

| Token | Boys light | Boys dark | Girls light | Girls dark |
| --- | --- | --- | --- | --- |
| `--bg-canvas` | `#F6F2E9` | `#11100E` | `#FAF5F0` | `#110D12` |
| `--bg-surface` | `#FFFFFF` | `#181613` | `#FFFFFF` | `#19131B` |
| `--bg-inset` | `#EDE7DA` | `#211E1A` | `#F4E9EE` | `#231B26` |
| `--text-primary` | `#0F1F1F` | `#F2EDE4` | `#261019` | `#F7EEF3` |
| `--accent` | `#0F625B` | `#E2A336` | `#B03E5B` | `#E5738A` |
| `--accent-hover` | `#0B4D48` | `#ECA93F` | `#93304A` | `#EE889D` |
| `--accent-fg` | `#FFFFFF` | `#141008` | `#FFFFFF` | `#1F090E` |
| `--status-done` | `#047857` | `#47C98E` | `#047857` | `#34D399` |
| `--status-warn` | `#B45309` | `#F28B3C` | `#B45309` | `#FBBF24` |
| `--status-urgent` | `#BE123C` | `#EF6461` | `#BE123C` | `#FDA4AF` |

## Typography
- **Primary Typeface**: [Cairo](https://fonts.google.com/specimen/Cairo) — modern geometric Arabic sans with clear numeral distinctions and excellent legibility at both micro (10px) and display scales.
- **Mathematical Typeface**: KaTeX font suite with forced LTR rendering (`direction: ltr !important`) and isolated Unicode bidi boundaries to prevent Arabic-mathematical glyph reversal.
- Use Amiri for `.font-display` and Outfit for tabular numerals in `.font-num`. Both fall back to Cairo.
- The shared type scale uses 32px for display, 24px and 19px for headings, 15px for body text, 13px for metadata and 12px for microcopy.

## Layout
- **Direction**: Right-to-Left (`rtl`) as root default with bidirectional support for mathematical formulae and code.
- **Responsive Grid**:
  - Mobile (360px - 640px): 1-column cards, sticky bottom action bars, touch-friendly swipeable tabs.
  - Tablet (641px - 1024px): 2-column balanced grid.
  - Desktop (1025px+): 3-column subject browser and 7/5 column admin workstation layout.
- **Rhythm**: Generous section spacing (32px-48px), tight element grouping (8px-16px).

## Elevation & Depth
- **Surface Elevation**: Soft, multi-stop drop shadows with subtle ambient diffusion. No harsh block offsets or gaudy outer glows.
- **Backdrop Blurs**: Subtle 12px-16px frosted glass for navigation bars and modals (`backdrop-blur-xl`).
- Dark surfaces use the active palette’s `--border-subtle`, `--surface-highlight` and `--card-shadow` tokens.

## Shapes

- Controls use `--r-control` (8px) and cards use `--r-card` (14px).
- Tailwind radii from `rounded-sm` through `rounded-lg` are 8px. The `xl` through `3xl` sizes are 14px.
- Pills use `--r-pill` (999px) or `rounded-full` (9999px).

## Components
- **Subject Catalog & Rows**: Clean editorial rows sorted by nearest upcoming exam, with countdown pills (`باقي X ي`), doctor badges, and compact schedule PDF links. Dual-doctor subjects display toggleable doctor tracks.
- **Lecture Reader (`/lecture?id=X`)**: Dedicated full-page study reader (approved layout) with mobile-scaled editorial titles (`18px` for long Arabic exam titles on mobile without hiding text), resource switcher (Audio, Video via `PortalVideoPlayer` / `media-chrome`, Interactive Quiz, Study Guide, Flashcards, Mind Map), and flat PDF downloads.
- **Doctor Track Switcher**: Integrated button tabs distinguishing dual instructors (e.g., دكتورة مروة vs دكتور وليد) with distinct badges.
- **Admin Smart Pipeline Card**: Real-time 5-stage stepper displaying PDF intake, prompt injection, NotebookLM generation, media packaging, and Telegram CDN sync.

## Do's and Don'ts
### Do's
- ✅ Maintain Egyptian academic voice in microcopy and guidance.
- ✅ Ensure KaTeX equations render LTR with adequate line spacing.
- ✅ Use subtle 1px luminous borders rather than thick 4px side borders on cards.
- ✅ Theme all browser surfaces (`::selection`, `:focus-visible`, `caret-color`, `::-webkit-scrollbar`).
- ✅ Optimize touch targets to >= 44x44px for student mobile phones.

### Don'ts
- ❌ Do NOT use generic AI indigo/purple/cyan tri-color gradients.
- ❌ Do NOT use kickers/eyebrows above main headings.
- ❌ Do NOT use cards nested inside cards.
- ❌ Do NOT use unicode emoji as icons where consistent SVG icons exist.
- ❌ Do NOT invert mathematical symbols or LaTeX formulae in RTL flow.
