# Permission Denied — P3 Handover (`feat/interface`)

## Scope & Base
- Repository: `https://github.com/Kedhar155/The-Great-Indian-Escape`
- Base branch: `P1` (`cc38e6c`)
- Working branch: `feat/interface`
- Style pivot approved by user: **DS Gen 5 (Pokémon Black & White) 2.5D top-down pixel-art** across `src/world/` (`art.ts`, `Apartment.ts`, `main.ts`, `index.html`) AND `src/ui/` (`contract.ts`, `audio.ts`, `styles.ts`, `index.ts`).

## Implemented
- **World Visual Overhaul (Gen 5 2.5D Top-Down)**:
  - Orthographic tilted top-down projection (`TILE = 24`) preserving exact `24×16` logical grid, collisions, sight/sound rays, and door openings in `src/world/grid.ts` untouched.
  - Warm wooden plank floors (Bedroom/Guest/Hall), cream-sage kitchen checkerboard, terracotta oxide entry tiles, white *kolam*, DS-style green/plum woven bordered rugs, vertical striped north walls with barred dusk windows, crisp dark exterior void (`#0b0a0e`).
  - Original chibi character sprites (`student`, `amma`, `appa`, `sibling`, `chithi`) with crisp `#1b1418` outlines, cel shading, contact shadows, 4-direction framing, walk/crouch/blink frames.
- **P3 Interface (`src/ui/index.ts`)**:
  - Preserves exact `mountUI(root, send) → { render, dispose }` contract.
  - Title screen over live world, Arjun 5:30 PM opening phone chat (`12% battery`), compact tactical HUD with deadline (`5:30–5:45 PM` + MM:SS), suspicion bar with hysteresis bands + shape/text icons, trust bar, animated cash delta flashes, inventory SVG icons (`EQP` badge on slippers), dialogue choices (`1–3` keys owned by P3), Sibling/Amma/Appa/Chithi portrait cards.
  - Signature cinematic banners (`CONTRACT TERMINATED` void stamp, `ACOUSTIC INCIDENT DETECTED`, `PERMISSION GRANTED`).
  - Pause, Controls, Settings (master/music/SFX volume + reduced motion persisted locally), and 5 differentiated ending treatments + second-beat victory cancellation phone gag.
- **Audio Engine (`src/ui/audio.ts` + `public/audio/*.wav`)**:
  - 17 deterministic procedurally synthesized WAV files (zero copyrighted/external assets): UI foley, modal steel tumbler clatter, betrayal sting, Mohanam permission/victory motifs, household evening ambience loop.
  - Adaptive Web Audio layers driven by suspicion band, comedic silence ducking, `(runId, alertId)` deduplication, autoplay-safe unlock, focus-loss suspend.
- **Assets (`public/ui/`)**:
  - Full/compact/mono/high-contrast SVG logos, favicon, void/granted stamps, 19 consistent SVG HUD/inventory/status icons, 4 painterly character bust portraits + 4 SVG fallback portraits, title background artwork.

## Verification
- `npm run typecheck` → exit 0
- `npm test` → 3 test files, 10/10 passed (`grid.test.ts`, `fixture.test.ts`, `tests/ui/ui.test.ts`)
- `npm run build` → exit 0 (`dist/assets/index-DTKKvppQ.js` ~1.31 MB / 365 kB gzip; Phaser chunk warning expected)
- Playwright capture (`tests/ui/capture.mjs`) → `Errors: 0 []` at `1280×720` and `1920×1080`
- Visual QA fixes applied & re-verified: Sibling speaker detection order (`₹50, or I tell Amma.`), bottom HUD hidden during choice dialog, room labels repositioned clear of top HUD/toasts, north-wall portrait & kolam placement cleared.

## Remaining / Dependencies for P1 & P2
- P2 `src/sim/index.ts` integration: currently uses P1 temporary mock `src/world/dev/sim.ts`. Real AI vision, suspicion rates, and director events plug in with zero changes to `mountUI`.
- Optional P1 follow-up: solid NPC collider so player stops adjacent instead of standing on Sibling tile; clip vision cones cleanly if desired in 2.5D view.
- Hosting & live demo recording (`docs/demo/DEMO_SCRIPT.md`, `docs/demo/RELEASE_CHECKLIST.md`) ready for team sign-off.
