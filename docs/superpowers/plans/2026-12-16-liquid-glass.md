# Liquid Glass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the dock, topbar buttons and modals an iOS-style Liquid Glass look, lighten the cards, keep phones smooth.

**Architecture:** Glass tokens in `:root` / light theme; one shared glass recipe (tint + backdrop blur + inset rim + top sheen) applied by selector list in `style.css`. Refraction: an SVG displacement filter in `index.html`, used only when `script.js` adds `html.lens` (Chromium with a real pointer).

**Tech Stack:** Plain CSS/JS; Playwright (`playwright-core`, `/usr/bin/google-chrome`) throwaway checks.

**Spec:** `docs/superpowers/specs/2026-12-16-liquid-glass-design.md`

## Global Constraints
- Purple–navy palette, layout, navigation unchanged.
- No sideways page scroll at 1366/390/320px, both themes.
- Version bump everywhere (`sw.js` CACHE, every `?v=`, `.brand-mark` URL) to 2.6.5.

## Review Focus
- Light theme: glass must not turn grey/washed; text contrast in dock and modals stays readable.
- Browsers without `backdrop-filter`: fall back to near-opaque tint (`@supports not`).
- Safari/Firefox must never get the `url(#…)` backdrop (would blank the dock) — guarded by `html.lens`.
- Cards on hover (border glow uses `--card-bg` as its fill) must not flash opaque/transparent.
- `prefers-reduced-motion`: no springy overshoot.

---

### Task 1: Glass tokens + recipe (dock, topbar buttons, modals, cards)
**Files:** Modify `style.css`
- [ ] Add `--glass-*` tokens (tint, rim, sheen, blur) to dark `:root` and light theme.
- [ ] Apply recipe to `.dock-panel`, `.theme-btn`, `.sync-pill`, `.modal`, `.modal-foot`; replace the `(hover: none)` no-blur rule with a lighter blur on touch.
- [ ] Cards: translucent `--surface` mix + 1px top rim; `--card-bg` follows it.
- [ ] Springy press on `.dock-item`, `.icon-btn`, `.btn` (overshoot easing).
- [ ] Playwright screenshots 1366/390/320 × dark/light; check no h-scroll.

### Task 2: Lens refraction on desktop Chromium
**Files:** Modify `index.html` (hidden SVG `<filter id="liquid-lens">`), `script.js` (add `lens` class), `style.css` (`html.lens .dock-panel` backdrop uses `url(#liquid-lens)`).
- [ ] Screenshot dock in Chrome with/without class; confirm distortion visible at edges and dock not blank.

### Task 3: Phone smoothness check + release
- [ ] Playwright with touch emulation 390px: measure rAF frame gaps over 3s with dock blur on; compare to blur off.
- [ ] Bump version to 2.6.5, update README if needed, commit, push, curl live `sw.js`.
