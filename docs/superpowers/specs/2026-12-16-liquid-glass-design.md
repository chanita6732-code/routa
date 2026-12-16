# Liquid Glass look — short design

**Intent.** The owner wants Routa to look like iOS 26 "Liquid Glass": see-through, blurred glass with a bright rim and a soft, springy press. Modern feel that matches the iPhone they use.

**Goals.** Glass on: the bottom dock, the topbar buttons, and pop-up modals/sheets. Cards get a lighter touch (slightly translucent + thin light rim) and must stay easy to read. Works on desktop, iPhone/iPad and Android, both themes.

**Non-goals.** No change to colors (purple–navy), layout or navigation. Lens/refraction distortion on phones (Android Chrome could do it but is heavy; deferred, owner agreed "later if hard").

**Anti-goals.** Stutter on phones (blur was removed from the dock on touch devices in cf8f7f1 because the drifting grid made it re-blur every frame). Text in cards harder to read.

**Constraints.** Plain CSS/JS, no build. Safari supports `backdrop-filter` (with `-webkit-`) but not SVG-filter backdrops, so refraction is Chromium-desktop only (`(hover: hover)` + `@supports`). Bump version per CLAUDE.md.

**Approaches.**
1. *CSS glass + rim highlight everywhere, SVG refraction on desktop Chromium only* — picked: same look on every phone, the "lens" is a bonus where it's cheap.
2. *SVG refraction on all Chromium incl. Android* — rejected for now: GPU cost on phones.
3. *Fake glass (no blur, just translucency + highlight)* — rejected: loses the see-through feel, which is the point.

**Phone performance.** Re-enable blur on touch devices only for small glass pieces (dock, topbar buttons), with a modest radius; modals are fine since the grid sits under a backdrop. Verify with a Playwright frame-time check at 390px that the dock blur doesn't drop frames badly; if it does, fall back to lower blur or pausing the grid drift behind it.

**Left to the builder.** Exact blur radii, tint percentages, rim gradients, spring curve.

## Part 2 — Liquid motion (approved 2026-12-16)

The owner felt the motion "isn't like iPhone" and picked three behaviours:

1. **Sliding glass indicator** in the dock: one glass blob behind the current page's button replaces the per-button highlight + dot; on page change it stretches toward the new button, then contracts (the "+" button is skipped over).
2. **Dock shrinks while scrolling down** (smaller, slightly faded, still tappable); returns on scroll up, at the bottom of the page, or on tap.
3. **Shine follows tilt**: the glass highlight on dock, topbar buttons and modals moves with device tilt. Desktop: follows the mouse. Android: on with no prompt. iPhone/iPad: Apple requires a permission prompt, so it's a **switch in Settings → Preferences** (owner chose this over prompting on first tap); the prompt shows when the switch is turned on.

All three are off under "reduce motion". New file `liquid.js` holds them, wired from `script.js` like the other components.
