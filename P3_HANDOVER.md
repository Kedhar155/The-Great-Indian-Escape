# Permission Denied — P3 Handover (`feat/interface`)

## Scope & Base
- Repository: `https://github.com/Kedhar155/The-Great-Indian-Escape`
- Base branch: `P1` (`cc38e6c`)
- Working branch: `feat/interface` (PR #1 targeting `P1`, never `main`)
- User-approved scope extension: Overhauled world presentation (`src/world/art.ts`, `src/world/Apartment.ts`, `src/main.ts`, `index.html`, `public/world/{sprites,props}/`) to **DS Gen 5 (Pokémon Black & White) 2.5D top-down pixel art** alongside full P3 interface/audio (`src/ui/`, `public/ui/`, `public/audio/`, `tests/ui/`, `docs/demo/`). `src/world/grid.ts`, `src/shared/*`, `src/sim/*`, `src/world/dev/*`, and `package*.json` are untouched.

## Implemented
- **P3 Interface (`src/ui/index.ts`, `contract.ts`, `styles.ts`)**:
  - Exact `mountUI(root, send) → { render(view, paused), dispose() }` contract; re-exports authoritative types from `src/shared/types.ts`.
  - Title screen over live 2.5D apartment (keyboard `ArrowUp`/`ArrowDown` + `Enter` working across `Play`, `Controls`, `Settings`), Arjun 5:30 PM opening phone chat (`12% battery`), compact tactical HUD (`5:30–5:45 PM` + `MM:SS`, suspicion hysteresis bands + non-color-only icons, trust bar, animated cash delta, original SVG inventory with `EQP` badge on slippers).
  - Character portrait dialogue (`1–3` keys owned by P3), signature banners (`CONTRACT TERMINATED` void stamp, `ACOUSTIC INCIDENT DETECTED`, `PERMISSION GRANTED`), pause/controls/settings modals (persisted volume sliders + reduced motion), 5 differentiated endings + non-spoiled Beat-2 Arjun cancellation gag + `Retry` / `New Run`.
- **Audio Engine (`src/ui/audio.ts`, `public/audio/`)**:
  - 17 deterministic procedurally synthesized WAV files + adaptive Web Audio suspicion layers + comedic silence ducking + strict `(runId, alertId)` deduplication + autoplay-safe unlock + focus-loss suspend.
- **DS Gen 5 World Overhaul (`src/world/art.ts`, `Apartment.ts`, `public/world/`)**:
  - 2.5D orthographic top-down projection (`TILE = 24`) preserving `grid.ts` 1:1.
  - 5 × 4×4 chibi directional sprite sheets (`student`, `amma`, `appa`, `sibling`, `chithi`) + 16 pixel-art Tamil household furniture/prop PNGs.

## Asset Origins & Licenses
| Path | Type | Origin & License |
|---|---|---|
| `public/audio/*.wav` (17 files) | Audio SFX & ambience | 100% original deterministic mathematical synthesis generated for this project. Project-owned / MIT-compatible. Zero third-party or copyrighted samples. |
| `public/ui/logo-*.svg`, `favicon.svg`, `stamp-*.svg`, `icons/*.svg` (19), `portraits/*.svg` (4) | Vector UI, logos & icons | 100% original authored SVGs created for this project (`logo-compact`, `logo-mono`, `logo-high-contrast` included as Section 4 brand deliverables). Project-owned / MIT-compatible. |
| `public/ui/portraits/*.jpg` (4 files, 256×256) | Character portraits | Original AI-generated artwork (Nano Banana) specifically prompted for Tamil household characters with zero third-party IP. |
| `public/world/sprites/*.png` (5 files, 4×4 sheets) & `public/world/props/*.png` (16 files) | Chibi sprites & furniture | Original AI-generated pixel-art sheets (Nano Banana) chroma-keyed and sliced locally; zero copied Nintendo/Pokémon assets. |

## Verification (Fresh Evidence)
- `npm run typecheck` → exit 0
- `npm test` → 3 test files, 12/12 passed (`grid.test.ts`, `fixture.test.ts`, `tests/ui/ui.test.ts` including `GameAudioManager` dedup & volume tests)
- `npm run build` → exit 0 (Vite production bundle; expected Phaser chunk size warning)
- `node tests/ui/capture.mjs` → PASS, `Errors: 0`: verified title menu keyboard nav, opening phone chat, Bedroom HUD, Sibling negotiation, Betrayal banner, Pause/Mute, Gate victory + Beat-2 Arjun gag (no premature spoiler), `R` retry reset, and zero horizontal overflow across `1280×720`, `1366×768`, `1920×1080`, `768×1024`, and `390×844`.

## Integration Notes for P1 & P2
- **P1 `tests/world/browser.mjs` deltas**: `browser.mjs` currently expects P1's temporary mock strings (`/Play/` case-sensitive vs uppercase `PLAY`, immediate bedroom on `Enter` vs Arjun opening overlay `Enter Bedroom` step, `Trust 40` inline text vs dedicated meter). Update `browser.mjs` when retiring `src/world/dev/` per `PROJECT_HANDOVER.md`.
- **P1 review required**: PR #1 includes user-requested `src/world/` + `public/world/` + `index.html` + `src/main.ts` Gen 5 visual upgrades; coordinate before merging to `P1`.
- **P2 integration**: Currently runs against P1 temporary mock `src/world/dev/sim.ts`. Real AI vision, suspicion dynamics, and director events plug in via `src/sim/index.ts` with zero changes to `mountUI`.
- **Demo & Release**: See `docs/demo/DEMO_SCRIPT.md` and `docs/demo/RELEASE_CHECKLIST.md`.
