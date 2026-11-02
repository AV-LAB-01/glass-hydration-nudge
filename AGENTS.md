# glass-hydration-nudge — AGENTS.md

## 1. What it is
From `PRD.md` and `README.md`: hydration and screen-break nudges with quiet hours and a one-tap water-glass log, aimed at phone-companion PWAs and notification-style glasses (Even Realities / MentraOS). General wellness estimates; not medical advice. No accounts; state in localStorage.

## 2. Stack and layout
Vanilla HTML/CSS/JS PWA, no build tools, no npm dependencies.
- Entry point: `index.html`; logic in `app.js` (nudge scheduler, quiet hours, one-tap log, BroadcastChannel `av-glass` ping/pong, localStorage persistence); `styles.css`; `sw.js` + `manifest.json`.
- `content/`, `store-art/`, `tests/` (`app.test.js`, `ui.test.js`), `build.js` (copies app into `dist/` and generates `dist/demo.html`).
- Status sources: `status.json` (stage V1), `GLASS-LOOP-STATUS.json` (round 1), `ISSUES.md`, `PRD.md`, `README.md`.
- Note: `checklist.md` lists store-art as unchecked although a `store-art/` folder exists on disk.

## 3. Run, build, test
- `npm test` — `node --test tests/*.test.js`. Verified 2026-10-26: 30 pass, 0 fail.
- `npm run build` — `node build.js`. Verified 2026-10-26: "Built dist/index.html and dist/demo.html".
No dev-server script exists; serve `dist/` from a local HTTP origin to check service-worker installation.

## 4. Current state
- Git repo: yes. Remote: `origin git@github.com:AV-LAB-01/glass-hydration-nudge.git`. Working tree clean at time of writing.
- V1 / M1 done: scheduler + quiet hours + one-tap log (600×600 HUD, Space = START/PAUSE, Escape = RESET, interval + quiet presets). `status.json` demo field says "none" but `GLASS-LOOP-STATUS.json` round 1 records a built `dist/demo.html` demo.
- M2 (daily summary + export) and M3 (Chrome ext + Android target + store listing) open.
- Reminders only run while the page is active; background notifications and real glasses integration are not implemented. No browser/device rendering test performed.

## 5. Next 3 steps
1. M2: daily summary view + log export (per PRD milestone list).
2. Store listing packet + confirm `store-art/` contents meet the hub standard (listing.html already exists — verify it is current).
3. Human device/browser test, including service-worker offline behaviour on a real origin.

## 6. Human-only
- Device test on real glasses / phone companion.
- Store/developer accounts for chosen platforms.
- Privacy review if camera/mic are ever used (none by default).
- Publishing, deploying, spending.

## 7. Rules
- Code changes follow `D:\AV-HUB\HUB-DASHBOARD\HUB-OPS\fleet\rules\PONYTAIL.md`.
- Hub rules: `D:\AV-HUB\HUB-DASHBOARD\HUB-VRXR\GLASS\AGENTS.md` (600×600 HUD, secrets never committed, human gates).
- Log changes in `BUILD_LOG.md`/`JOURNAL.md`; the wrapper appends `D:\JOURNAL.md`.
