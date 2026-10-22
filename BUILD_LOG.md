
## 2026-10-21 — Review / fix / test, round 1
- Added dependency-free npm test/build scripts; build generates dist/index.html and an isolated simulated dist/demo.html.
- Fixed START crash (non-existent currentCue), fired-tip display, preset restoration, blocked-storage startup and keyboard button handling.
- Made HUD responsive with wrapping controls, device-width viewport and visible keyboard focus.
- Fixed local-calendar daily rollover on reads/restoration, invalid saved values and interval changes after a nudge; bounded stored history.
- Corrected relative manifest/service-worker paths and isolated cache cleanup by application scope.
- Added regression tests for core timing, time zones, state validation, DOM interactions, build resources and cache isolation.
- Verification recorded in GLASS-LOOP-STATUS.json. No files deleted; no dependencies installed; no network, publication or device testing.
- Final result: npm test 30/30; npm run build passed; node --check passed for all 5 JS files. Demo tested with Node VM DOM harness; browser/device checks remain.
