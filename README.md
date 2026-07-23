# Slop Detector

A Chrome extension that highlights AI slop in your X (Twitter) feed and lets you block the author in one click.

## What it does

- **Scans your feed as you scroll.** A MutationObserver watches X's virtualized timeline and scores every post with a local heuristic engine — 12 weighted signals covering AI-signature phrases ("delve", "game-changer", "let that sink in"), *"it's not X, it's Y"* constructions, em-dash density, hook + listicle threads, emoji-bullet lists, engagement-bait endings, hashtag stuffing, reply-guy filler praise, statistic hooks ("99% of people…"), and the staccato one-line-paragraph "broetry" format.
- **Highlights flagged posts** with an orange outline and a `⚠ Slop` badge. Clicking the badge shows *why* it was flagged, plus **Block @author**, **Not slop**, and an allowlist link.
- **One-click block.** The Block button drives X's own block flow (⋯ menu → Block → confirm) for you. Blocking is never fully automatic — you stay in control, so a false positive can't nuke a real person.
- **Optional AI verification.** Add an Anthropic API key in Options and borderline posts are double-checked by Claude (Haiku) before being flagged — batched, cached, and budget-capped (≈ fractions of a cent per batch). Without a key the extension is 100% local and makes **zero network requests**.

## Install

```bash
npm install
npm run build
```

Then in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select the `dist/` directory
4. Open [x.com](https://x.com) and scroll

## Configure

- **Popup** (toolbar icon): enable/disable, sensitivity (low / medium / high), stats, reset.
- **Options**: Anthropic API key (+ test button), toggle AI verification, allowlist of handles that are never flagged.

Sensitivity maps to score thresholds (0–100 scale): low flags ≥75, medium ≥60, high ≥45. Posts in the borderline band just below the threshold are escalated to Claude when a key is configured; otherwise they pass.

## Privacy

- No analytics, no tracking, no servers.
- Heuristics run entirely in your browser.
- With AI verification on, only the **text** of borderline posts (no handles) is sent to `api.anthropic.com`. The API key is stored unencrypted in the extension's local storage and sent nowhere else.

## Development

```bash
npm test            # vitest — heuristic signal + fixture corpus + API parsing tests
npm run typecheck   # tsc --noEmit
npm run build       # vite (ESM background/popup/options) + vite (IIFE content script)
```

Key layout:

```
src/core/        pure detection engine (no chrome/DOM deps — fully unit-tested)
src/content/     scanner, extraction, overlay, block-flow automation
src/background/  service worker: Claude escalation, verdict cache, stats
src/popup/       toolbar popup
src/options/     options page
```

All X DOM selectors live in one `SELECTORS` const (`src/content/extract.ts`) so a markup change on X's side is a one-file fix.

## Disclaimer

This extension automates clicks on X's own UI on your behalf (only when you press Block). Use at your own discretion; X's DOM changes may temporarily break extraction or the block flow until selectors are updated.
