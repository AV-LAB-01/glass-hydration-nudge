# PUBLISH-READINESS - Hydrate (glass-hydration-nudge)

Checked 2026-10-29 by file inspection, plus `npm test` and `node --check` (no install, no download, nothing published or submitted). Stage on disk: V1 (status.json, 2026-10-07).

**Target marketplace:** GlassApps catalogue (human account and submission, needs a public listing URL) plus adding the HUD URL in Ray-Ban Display Developer Mode (human, on the headset). Meta's own store does not exist yet (GLASS/SHIP.md). Apple App Store and Google Play are not targets for these folders.

## Test evidence (run 2026-10-29)
- `npm test`: 30 tests, 30 pass.
- `node --check` on app.js, build.js, sw.js and tests: pass.

## Present
- Web HUD: `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.json`, icons, `dist/` build (dist/demo.html only)
- Interval nudge scheduler, quiet-hours presets, tip lines, one-tap glass log with day rollover, default goal of 8 glasses
- Store art, `STORE-LISTING.md` draft, `listing.html`, PRD.md, ISSUES.md, AGENTS.md
- Own git repo (origin AV-LAB-01/glass-hydration-nudge, private)

## Missing
- `privacy-policy.html` and `terms.html`
- Locales (English only)
- Background reminders: nudges only fire while the page is running; no notifications or service-worker alarms are implemented (GLASS-LOOP-STATUS)
- Daily summary and export (deferred to M2 in ISSUES.md)
- Public listing URL: the AV-LAB-01 repos are private and GitHub Pages is off (SHIP.md); the live copy is on av-linux, tailnet and LAN only
- Live support contact (STORE-LISTING says a human must set it)
- GlassApps account and submission (human only)
- Device test on Ray-Ban Display and screenshots captured from the real device

## Flags (listing or draft claims against the code)
- STORE-LISTING screenshot caption 1 reads 'ml logged today'. The code counts glasses (goal of 8), and the word 'ml' appears nowhere in app.js or index.html. Change the caption to a glass count.
- Short description says 'interval water nudges in a glanceable HUD'. Accurate only while the tab or HUD page stays open; do not promise that it reminds you in the background.
- Notes line 'plateaued' is internal; do not copy into any store field.

## Single next human step
Decide the reminder model (page open only, or a phone notification route), then write the privacy page and test on the Ray-Ban Display.
