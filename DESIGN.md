---
version: alpha
name: Communist Capitalism
description: A 1930s black and white newsreel with one red spot colour. Russo One capitals, PT Serif text, typewriter labels, cream rules on black, no rounded corners.
colors:
  primary: "#d3281c"
  on-primary: "#ffffff"
  background: "#0b0a09"
  on-background: "#ece7d8"
  surface: "#131210"
  on-surface: "#ece7d8"
  muted: "#2b2926"
  on-muted: "#b8b3a5"
  accent: "#2b2926"
  border: "#ece7d8"
  input: "#ece7d8"
  ring: "#ece7d8"
  error: "#d3281c"
  success: "#ece7d8"
  warning: "#d3281c"
  chart-1: "#d3281c"
  chart-2: "#ece7d8"
  chart-3: "#b8b3a5"
  chart-4: "#6e6a62"
  chart-5: "#d3281c"
typography:
  display:
    fontFamily: Russo One
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Russo One
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.025em
  headline-md:
    fontFamily: Russo One
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.015em
  title:
    fontFamily: Russo One
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
  body-lg:
    fontFamily: PT Serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: PT Serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: PT Serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: PT Serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.25
  label-sm:
    fontFamily: PT Serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
  numeric:
    fontFamily: PT Serif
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

A 1930s black and white newsreel with one red spot colour. The creator's design of 2026-12-13 (steer 59), from `docs/design-reference/newsreel-v37.html`. The tokens live in `src/index.css`; the reference's own styles live in `src/newsreel.css`.

- Black `#0b0a09`, greys `#2b2926` `#6e6a62` `#b8b3a5`, cream `#ece7d8`, red `#d3281c`. No green: a win is cream, red is for the one thing to press and for losses and marks.
- Headlines and big numbers: Russo One capitals. Text: PT Serif. Labels and small print: Special Elite (typewriter). All three and gsap ship with the site; nothing loads from an outside host.
- No rounded corners. Cream rules on black, double frames, hard offset shadows on buttons. One look, dark only. Receipts are cream paper (`.slip`).
- Words: callers are "Comrades", sign-in is "Join the party", a call is Liked, sizing, then Taken or Passed. Say X or tweet, never telegram or wire. No leverage in any example.
- The logo is the rabbit emblem: the `#emb` symbol in `index.html`, drawn with `src/components/emblem.tsx`; `public/favicon.svg`, `favicon.png`, `favicon.ico`, `apple-touch-icon.png` and `logo.png` are made from `docs/design-reference/rabbit-emblem.png`.
- Home: the hero film, the facts strip with the live pot, the ticker, a strip with the places and Join the party, then Reel 2 to 6: how it works, the people's pot, the people's trades, all calls, comrades, and how to join.
- The film is the reference's, unchanged: `src/film/reel.svg.html` is its drawing and `src/film/reel.js` its script (same scenes, words and timing, example numbers kept). Change them only from a new reference. It pauses off screen, and reduced motion gets the still title card.
- Every number below the film is live. Charts are drawn from saved history only: the pot line from closed trades, each trade's line from its saved prices. No history, no chart.
- The pictures made for sharing (`functions/card.ts`, `public/card-pot.png`) still wear the old look.
