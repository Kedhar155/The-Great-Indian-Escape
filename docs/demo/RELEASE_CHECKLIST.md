# Release Checklist (P3)

- [x] `mountUI(root, send)` exported from `src/ui/index.ts` returning `{ render, dispose }`
- [x] Zero remote runtime asset dependencies (all SVG, portraits, and WAV files local in `public/`)
- [x] Offline-capable Web Audio manager with autoplay unlock, mute, volume sliders, focus-loss pause, and `(runId, alertId)` deduplication
- [x] DS Gen 5 (2.5D top-down) visual alignment across world sprites, apartment tiles, and UI frames
- [x] `npm run typecheck` passes (0 errors)
- [x] `npm test` passes (10/10 tests)
- [x] `npm run build` passes (Vite production bundle)
- [x] Playwright desktop screenshot & flow verification (`1280×720`, `1920×1080`)
- [ ] Merge `feat/interface` PR into `P1` after team review
- [ ] Integrate P2 `src/sim/index.ts` and rerun master slice tests (`caught vs timeout`, live AI vision cones, director fallback)
- [ ] Verify signed-out public deployment URL before Devpost submission
