<!-- stardust:provenance writer=direct read=stardust/current/_brand-extraction.json synthesized=prototype-only-system -->
---
name: Adobe Seller Readiness
description: A clear, brand-faithful entry to seller preparation.
colors:
  adobe-red: "#e60000"
  portal-plum: "#251522"
  page-ground: "#f7f5f4"
  surface: "#ffffff"
  ink: "#000000"
  muted: "#6b7280"
typography:
  heading-xxl: { fontFamily: "adobe-clean, Arial, sans-serif", fontSize: "64px", fontWeight: 700, lineHeight: 1.04 }
  heading-xl: { fontFamily: "adobe-clean, Arial, sans-serif", fontSize: "56px", fontWeight: 700, lineHeight: 1.08 }
  heading-lg: { fontFamily: "adobe-clean, Arial, sans-serif", fontSize: "40px", fontWeight: 700, lineHeight: 1.15 }
  heading-md: { fontFamily: "adobe-clean, Arial, sans-serif", fontSize: "28px", fontWeight: 700, lineHeight: 1.2 }
  body: { fontFamily: "adobe-clean, Arial, sans-serif", fontSize: "18px", fontWeight: 400, lineHeight: 1.55 }
  body-sm: { fontFamily: "adobe-clean, Arial, sans-serif", fontSize: "15px", fontWeight: 400, lineHeight: 1.55 }
rounded:
  primary: "16px"
  button: "24px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
  2xl: "96px"
  section: "48px"
components:
  button-primary: { backgroundColor: "{colors.adobe-red}", textColor: "{colors.surface}", rounded: "{rounded.button}", padding: "14px 24px" }
  link: { textColor: "{colors.portal-plum}" }
---
# Design System: Adobe Seller Readiness

## Overview
Brand-faithful, task-led landing for a seller visiting between meetings on a laptop or phone in normal office light. Light ground supports fast scanning; plum holds the focused preparation moment. This system applies only to the root landing page, not the protected portal or shared chrome.

## Colors
Inherit the six captured colors. Red belongs to primary action and focused emphasis, not decorative gradients. Pure white and black are intentional captured-brand inheritance, not new defaults.

## Typography
Adobe Clean remains the identity. Hosted regular and bold cuts; no unsupported variable-axis declarations. Clear scale from 18px body to 64px desktop display; 44px mobile display. The original 72px prototype display is tightened for production without changing its hierarchy. No eyebrows, uppercase metadata costume, or gradient text.

## Layout
Desktop at 1000px: centered 1200px content with 24px exterior gutters. This uses the project's established 1200px content rule inside the measured 1248px outer shell, rather than inheriting the root's accidental 778px half-empty column. Mobile: full-width modules, no container side padding or rounded outer corners; text retains internal 24px padding.

## Elevation & Depth
Flat surfaces and full-width rules. No halos, glass, lifted-card grid, or decorative shadows.

## Shapes
16px desktop module corners; pill primary links. Mobile modules are squared and edge-to-edge.

## Components
Plain semantic links for navigation. Primary sign-in is red. Accessible button disclosures retain the authored headings and paragraphs and reveal sign-in links; fragment navigation opens the corresponding path. Brand mark and legal links come from the unchanged shared header/footer.

## Do's and Don'ts
Do make the next action obvious; preserve authentic destinations and legal links. Do keep white/plum contrast high. Don't invent accounts, metrics, courses, testimonials or resource availability. Don't reproduce the source's empty media rectangle or unusable QR teaser as decoration.
