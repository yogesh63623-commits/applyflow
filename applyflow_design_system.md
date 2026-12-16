---
name: "ApplyFlow SaaS Design System"
description: "Minimalist, high-clarity light-mode SaaS design system for the ApplyFlow AI Job Application & Autofill Platform."
---

## Overview

ApplyFlow is a multi-user AI job application and autofill platform designed for job seekers managing high-volume applications across LinkedIn, Naukri, Indeed, and Unstop. The interface embodies **Minimalist SaaS Precision**: crisp white surfaces (`#FFFFFF`), soft slate secondary containers (`#F8FAFC`), hairline light-gray borders (`#E5E7EB`), and a sharp royal blue primary accent (`#2563EB`) that directs attention to primary actions like syncing jobs and auto-filling applications.

Every view prioritizes scannability, generous whitespace, and clear visual hierarchy so candidates can evaluate match scores, compensation, and relocation fit in seconds without visual clutter.

## Colors

The palette is anchored in a high-contrast light mode. Pure white (`#FFFFFF`) forms the primary canvas and interactive cards, soft slate (`#F8FAFC`) distinguishes secondary drawers and metric surfaces, and royal blue (`#2563EB`) signals primary actions and active navigation states. Emerald green is reserved strictly for high-match AI scores and verified status indicators.

```yaml
colors:
  primary: "#2563EB"
  on-primary: "#FFFFFF"
  primary-hover: "#1D4ED8"
  primary-container: "#EFF6FF"
  on-primary-container: "#1E40AF"
  surface: "#FFFFFF"
  surface-subtle: "#F8FAFC"
  surface-muted: "#F1F5F9"
  on-surface: "#0F172A"
  on-surface-secondary: "#475569"
  on-surface-muted: "#627188"
  border: "#E5E7EB"
  border-strong: "#CBD5E1"
  success: "#059669"
  on-success: "#1C1C1C"
  success-container: "#ECFDF5"
  on-success-container: "#065F46"
  warning: "#D97706"
  on-warning: "#2A2A2A"
  warning-container: "#FFFBEB"
  on-warning-container: "#92400E"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FEF2F2"
  on-error-container: "#991B1B"
```

## Typography

ApplyFlow pairs **Plus Jakarta Sans** for page titles, KPI figures, and section headings with **Inter** for dense job metadata, form labels, and body copy. **Source Code Pro** is used exclusively for personal API keys and technical identifiers.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop shell uses a fixed `240px` left navigation sidebar paired with a fluid main workspace (`max-w-7xl` inner grid). On tablet and mobile viewports, the sidebar collapses behind a top drawer toggle and the 2-column (70% / 30%) feed-and-vault grid stacks vertically. Spacing follows a strict `4px` / `8px` grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-base: 16px
  gutter-lg: 20px
  gutter-xl: 24px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through crisp `1px` `#E5E7EB` borders and tonal surface contrast (`#FFFFFF` cards over `#F8FAFC` drawers or `#FFFFFF` canvas) rather than heavy drop shadows. Interactive cards use a subtle `0 1px 2px rgba(15, 23, 42, 0.04)` resting shadow that lifts slightly on hover (`0 4px 12px rgba(15, 23, 42, 0.06)`).

## Shapes

Corners are clean and modern: `8px` default for buttons, inputs, and inner pills; `12px` for job cards, KPI cards, and drawers; `9999px` for status badges, match score pills, and avatars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and immediate, reinforcing SaaS responsiveness without decorative animation. Interactive hover and focus transitions complete in `150ms`; drawer and modal entrances decelerate over `220ms`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, efficient, and encouraging. Avoid hype or buzzwords.
- **Capitalisation:** Title Case for navigation items, page titles, and primary CTA labels; Sentence case for subtitles, helper text, and form descriptions.
- **Action labels:** Use clear verb phrases (`Auto-Fill & Apply`, `Sync New Jobs`, `Save Profile`).
- **Numbers & currency:** Use `tabular-nums` for all KPIs, match percentages (`92% Match`), and Indian LPA salary ranges (`₹6 - 8 LPA`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
