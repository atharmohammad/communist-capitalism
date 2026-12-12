---
version: alpha
name: Communist Capitalism
description: Brutalist red, beige and black. Heavy condensed capitals, plain Helvetica, 2px black rules, no rounded corners, no shadows.
colors:
  primary: "#cf1319"
  on-primary: "#fff8ea"
  background: "#e7ddc9"
  on-background: "#131110"
  surface: "#efe6d3"
  on-surface: "#131110"
  muted: "#ddd2ba"
  on-muted: "#5a5247"
  accent: "#ddd2ba"
  border: "#131110"
  input: "#131110"
  ring: "#131110"
  error: "#cf1319"
  success: "#17803d"
  warning: "#cf1319"
  chart-1: "#cf1319"
  chart-2: "#131110"
  chart-3: "#17803d"
  chart-4: "#5a5247"
  chart-5: "#cf1319"
typography:
  display:
    fontFamily: Anton
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Anton
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.025em
  headline-md:
    fontFamily: Anton
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.015em
  title:
    fontFamily: Anton
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
  body-lg:
    fontFamily: Helvetica
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: Helvetica
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: Helvetica
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: Helvetica
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.25
  label-sm:
    fontFamily: Helvetica
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
  numeric:
    fontFamily: Helvetica
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.2
    fontFeature: "\"tnum\" 1"
rounded:
  sm: 0px
  md: 0px
  lg: 0px
  xl: 0px
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 0px
  md: 0px
  lg: 0px
  xl: 40px
  2xl: 64px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 24px
  touch-target: 44px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 12px
  button-primary-hover:
    backgroundColor: "oklch(0.24 0.01 85 / 0.8)"
  button-secondary:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    rounded: "{rounded.md}"
    height: 36px
  button-mobile-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 44px
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 10px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 24px
  badge:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.on-background}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 8px
  list-row:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 12px
  list-row-hover:
    backgroundColor: "{colors.accent}"
  toast:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
  divider:
    backgroundColor: "{colors.border}"
    height: 1px
  input-edge:
    backgroundColor: "{colors.input}"
    height: 1px
  focus-ring:
    backgroundColor: "{colors.ring}"
    size: 3px
  status-success:
    backgroundColor: "{colors.background}"
    textColor: "{colors.success}"
  status-warning:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.on-background}"
  chart-series-1:
    backgroundColor: "{colors.chart-1}"
  chart-series-2:
    backgroundColor: "{colors.chart-2}"
  chart-series-3:
    backgroundColor: "{colors.chart-3}"
  chart-series-4:
    backgroundColor: "{colors.chart-4}"
  chart-series-5:
    backgroundColor: "{colors.chart-5}"
---

# Communist Capitalism: the look

Brutalist: red, beige and black. The creator's design of 2026-12-11 (steer 46). The tokens live in `src/index.css`; this file says what they are and why.

- Page `#e7ddc9`, cards `#efe6d3`, ink `#131110`, red `#cf1319`. Green (`#17803d`) only for profit.
- Headlines and big numbers: Anton, capitals, tight. Text: plain Helvetica/Arial, often bold. No monospace.
- No rounded corners, 2px black rules, no shadows. One look, light only.
- Words: callers are "Comrades", sign-in is "Join the party", a refused call is DENIED.
- Home: the opening fits one laptop screen (nav, title with both numbers red, four numbers on rules with the rabbit, the animated three-step row, the red arrow). Below: The people's pot, The people's trades (one row, sideways scroll), All calls.
- Motion respects reduced motion: the animated row rests on its finished picture and the arrow stands still.
- The logo is the creator's M1 picture, shown round: `public/logo.png` in the nav and beside the bot's replies, `public/favicon.png` and `favicon.ico` as the tab icon. The source is `docs/design-reference/logo-m1-512.png`.
- The rabbit and the three-step animation are copied from the creator's reference, `docs/design-reference/final-brutalist.html`: the same markup, styles (`src/index.css`, under `.flw`, `.bun`, `.bunt`) and clock (a 9 second loop). Do not restyle them; change them only from a new reference. The one difference: on a phone the small chart narrows, then hides, so the second step fits.
