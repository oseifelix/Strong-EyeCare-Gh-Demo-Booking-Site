---
name: "Strong Eye Care — Clinical Optical Design System"
description: "A clean, trustworthy healthcare and optical design system built for Strong Eye Care in Kumasi, Ghana, balancing clinical authority with warm patient accessibility."
---

## Overview

Strong Eye Care's design system pairs crisp clinical clarity with approachable, mobile-first usability for patients in Kumasi, Ghana, and efficient operational control for clinic staff. The aesthetic is **Corporate / Modern Healthcare**: generous whitespace, soft ice-blue tonal layers, deep navy typographic anchors, and high-contrast medical blue and teal actions. Every touch target, form control, and status indicator is designed for immediate legibility on mobile screens and desktop workstations alike.

## Colors

The palette preserves Strong Eye Care's exact brand colors—crisp white (`#FFFFFF`), soft ice-blue (`#F4F8FB`), deep navy (`#0F2942`), vibrant medical blue (`#1A73E8`), and subtle teal (`#0D9488`)—while pairing interactive text-bearing surfaces with WCAG AA contrast-compliant roles.

- **Brand Accents:** `medical-blue` (`#1A73E8`) and `trust-teal` (`#0D9488`) anchor brand identity, icons, and decorative trust highlights.
- **Interactive Primary & Secondary:** `light.primary` (`#005BC0`) and `light.secondary` (`#006A61`) guarantee >= 4.5:1 contrast with white text on buttons and active pills.
- **Surfaces & Ink:** Crisp white (`#FFFFFF`) cards rest on soft ice-blue (`#F4F8FB`) sections, with deep navy (`#0F2942`) primary text and slate-navy (`#314863`) secondary copy.

```yaml
colors:
  crisp-white: "#FFFFFF"
  ice-blue: "#F4F8FB"
  deep-navy: "#0F2942"
  medical-blue: "#1A73E8"
  trust-teal: "#0D9488"
  success: "#006A61"
  on-success: "#FFFFFF"
  success-container: "#B3FFF3"
  on-success-container: "#00201D"
  warning: "#9E4300"
  on-warning: "#FFFFFF"
  warning-container: "#FFDBCB"
  on-warning-container: "#341100"
  light:
    primary: "#005BC0"
    on-primary: "#FFFFFF"
    primary-container: "#D8E2FF"
    on-primary-container: "#001A41"
    secondary: "#006A61"
    on-secondary: "#FFFFFF"
    secondary-container: "#B3FFF3"
    on-secondary-container: "#00201D"
    surface: "#FFFFFF"
    surface-subtle: "#F4F8FB"
    surface-container-low: "#F4F8FB"
    surface-container: "#E9F1FF"
    surface-container-high: "#D1E4FF"
    on-surface: "#0F2942"
    on-surface-variant: "#314863"
    outline: "#617996"
    outline-variant: "#D1E4FF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#410002"
```

## Typography

Strong Eye Care uses a high-legibility contrast pairing: **PT Serif** for display and section headlines to convey clinical authority and warmth, **PT Sans** for all body copy, form labels, and navigation to ensure effortless scanning on mobile devices, and **PT Mono** for appointment timestamps, KPI metrics, and contact numbers.

```yaml
typography:
  display-lg:
    fontFamily: "PT Serif"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "PT Serif"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "PT Serif"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "PT Serif"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.15px
  headline-md:
    fontFamily: "PT Serif"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  title-lg:
    fontFamily: "PT Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "PT Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "PT Sans"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "PT Mono"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "PT Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **Mobile-First Fluid Grid** (`390px` single-column stack with `16px` page margins and `44px+` tap targets) that expands to a **12-Column Centered Container** (`max-w-6xl`, `1152px`) on tablet and desktop viewports (`md:` / `lg:`). All spacing adheres to a `4px`/`8px` rhythm, keeping internal component padding distinct from section spacing.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on **Tonal Layering and Crisp Hairline Borders** rather than heavy drop shadows. Primary content sections alternate between `crisp-white` (`#FFFFFF`) and `ice-blue` (`#F4F8FB`), while interactive cards use `1px` `light-outline-variant` borders and subtle ambient elevation (`shadow-sm`) on hover or selection.

## Shapes

Cards, form containers, and buttons use approachable, modern rounded corners that feel welcoming in a healthcare setting without looking playful. Nested elements step down their corner radius relative to their parent container.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. Interactive state changes (hover, service card selection, pill toggles) respond within `120ms`, while confirmation banners and modal drawers enter smoothly over `240ms`. All transitions animate only `transform`, `opacity`, and color properties, honoring `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Clear, reassuring, and respectful. Copy speaks directly to patients in Kumasi without clinical jargon ("Request your visit in under 60 seconds—no account required").
- **Capitalisation:** Title Case for primary headings, service names, and CTA buttons; Sentence case for descriptions, form helper text, and clinic policies.
- **Button & Action Labels:** Action-oriented verb phrases (`Book Your Eye Exam`, `Confirm Appointment Request`, `Export to Excel (CSV)`, `Get Directions`).
- **Numbers & Dates:** Ghana local phone format (`024 284 5206`), 12-hour clinic hours (`8:00 AM – 6:00 PM`), and tabular numerals on all KPIs and booking timestamps.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
