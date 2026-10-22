# Glass Hydration Nudge

Local hydration and screen-break reminder prototype. General wellness estimates; not medical advice.

## Local checks

Requires Node.js and npm already installed. No dependencies or installation step.

- `npm test` runs core logic, simulated DOM, build-resource and service-worker scope tests.
- `npm run build` copies the app into `dist/` and generates `dist/demo.html`.
- Open `dist/demo.html` to try the controls without camera or microphone access. START begins a five-minute simulated interval; +5 minutes triggers a due nudge; +1 day exercises daily rollover.
- The regular app is `dist/index.html`. Serve the `dist/` folder from a local HTTP origin to check service-worker installation. Paths support nested hosting.

The demo uses separate storage and does not connect to the glasses BroadcastChannel. The main page stores its schedule and log locally, restores running schedules as paused, and counts days using the device's local calendar.

Reminders run while the page is active; browser suspension can delay them. Background notifications and real glasses integration are not implemented or verified. Browser rendering, installed-PWA offline behaviour and device checks remain for a human.

The build overwrites its named output files without deleting other files.
