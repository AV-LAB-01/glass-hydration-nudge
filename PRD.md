# glass-hydration-nudge — PRD

- **What:** Hydration and screen-break nudges with quiet hours and a one-tap log. Not medical advice.
- **Targets:** phone-companion PWA; notification-style glasses (Even Realities / MentraOS).
- **Effort:** Low.
- **Stack:** vanilla HTML/CSS/JS PWA, no build tools (same as the other glass apps); reuse WEARABLES `shared/av-protocol.js` via BroadcastChannel `av-glass`.
- **Privacy:** no accounts; state in localStorage; camera/mic only with explicit consent and on-device processing where possible; never store faces.
- **Milestones:** M1 schedule + one-tap log + quiet hours → M2 daily summary + export → M3 Chrome ext + Android target + store listing.
- **Source:** Muse research `../_research/GLASS-MARKET-2026-10.md` §4 (demand marked UNVERIFIED).
