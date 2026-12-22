# Permission Denied | P1 handover
Read both files in docs first. User requests P1 only, fixed student, original polished iso art, isolated mocks. Never commit or push without approval. Maintain this log at milestones. No credentials needed.
## Base
Empty public Kedhar155/The-Great-Indian-Escape created Dec 22 2026 12:06:54 IST (after 11:45). Local unborn P1 per request, origin configured. No revision yet. Both supplied briefs copied verbatim. Node 24 npm 11.
## Architecture and priorities
P1 owns Vite/TS/Phaser, shared types and balance, single loop, grid, rendering and integration. Establish shared files and re-export stubs first, then grid and tests, pixel assets, runtime, browser checks, handoff. P2 replaces src/sim/index.ts with createSim, P3 replaces src/ui/index.ts with mountUI per master. Keep all temporary implementations in src/world/dev. After approved base, branch feat/household and feat/interface from same revision. No actual AI, audio, deployment or publication by P1.
## Shared base prepared
Created .gitignore, package.json, tsconfig.json, index.html, src/shared/{types,config}.ts with exact master types, weekend and sampleView plus balance, and both index.ts stubs. Ownership now transferred. npm ci then npm run dev. npm run typecheck, npm test, npm run build, npm run preview and npm run test:browser. Runtime and fixtures pending.
## Map implemented
npm install finished with one package-lock.json. src/world/grid.ts holds furniture footprints, 24×16 logical centres, six edge openings, supercover corner checks, movement and interaction selection, Clock. Sofa blocks sight for all stances since Grid.blocked has no stance. Actors never block. Next add tests, art and runtime.
## Grid verified, environment started
npm test passed 4 Vitest cases in tests/world/grid.test.ts after moving a speed comparison to an unobstructed row. src/world/art.ts begins original native pixel rendering, generated offline at startup to avoid external licenses or asset downloads. Next furniture and characters.
## Art library
src/world/art.ts now includes bespoke furniture and animated student, family, fan, TV and fallen tumbler textures. No third-party visual assets. Next implement local stand-ins, Phaser loop, inspect screenshots and verify interaction and resets.
## Temporary adapters ready
src/world/dev/{sim.ts,ui.ts,ui.css} implement stationary actor fixtures, E targets, choices and a silent keyboard-accessible DOM overlay. ?demo forces betrayal after hire. No real detection, director, audio or mute yet. Tests for real P2/P3 behaviours wait for integration. Next hook Phaser, test and polish.
## Single scene wired
src/main.ts and src/world/Apartment.ts implement fixed ticks, camera, input, choices, pause, disposal, sprite depth, cues and prompts. Logical keys D increases x, S increases y. Next typecheck, build, Playwright and visual review. Production release still requires actual P2/P3 modules.
## Production smoke check
npm run build passed (Phaser bundle size warning). Chrome via Playwright boots and moves. tests/world/browser.mjs uses local Vite preview, simulated RAF, real key events, screenshots ignored in test-results. npm run test:browser requires Chrome or BROWSER_CHANNEL=msedge. Extending through both exits, focus, ten retries. Initial screenshot shows duplicate room tag and oversized bedroom bookcase to fix.
## Both exits verified
Corrected browser kitchen walk to align with x20. Fixed oversized bookcase and duplicate label. Production Chrome completed negotiation and hall escape, ten same-seed retries and New Run, with two keydown listeners, one RAF and one canvas. Reviewed 1280×720, 1366×768, 390×844. Added tests/world/fixture.test.ts for stand-in behaviour. Next improve gate, zoom and occlusion, add explicit actor count, wall and debug fixture checks, rerun and document.
## Visual and fixture refinements
Improved portrait zoom and occlusion, gate frame and garland, light pools, stride, cup tumble and sink hint. Added dev-only ?demo F7/F8 for clatter and dummy loss. Added README.md and public/world/README.md. Source formatted with Prettier. Both docs match original SHA-256 hashes. Expanded browser checks running.
## Current status — P1 playable and approved for handoff
This section supersedes earlier milestone notes. Repository https://github.com/Kedhar155/The-Great-Indian-Escape.git. P1 builds on main 19082da (initial README). User authorized committing and pushing this prototype and handover to P1. Do not publish a deployment or send messages. Keep the local work intact. Vite was started at http://127.0.0.1:5176/ and may need restarting in a future session.

### What works
- One Phaser Canvas scene under a separate DOM overlay. No character selection. Original pixel art textures, five rooms, labels and cutaway edges, player and NPC poses, facing cones, fan, TV, dust, light, footstep rings and tumbler flash/animation. Props fade near the player. The camera follows and rescales.
- Logical tile controls, sliding, six two-way doors, two routes, fixed 1/60 ticks, one-shot E interaction within 1.5 tiles, dialogue lock, Esc and blur pause, result retry, new seed, per-run ID and disposal. Edge tracing checks both corner paths. Sofa, books, TV, wardrobe, fridge and gate obstruct sight. Sound uses walls only. No room bounds or door changes from the master. See furniture in src/world/grid.ts for additional occupied tiles. Actor positions come from View. The upper-left origin uses integer centres, 0° faces +x.
- Seed 42 Weekend fixture only. Local mock choices, single-use pickups, slippers, washing, permission, diversion and optional betrayal, tumbler and mixer, timeout and both exits. See README for keyboard and route tips. No services, environment files or keys required.
- File inventory is in the milestone log above. tests/world/demo.mjs is an additional real-time dev smoke test. node_modules, dist, test-results and local environment files are ignored.

### Verified commands (Windows, Node 24.21, npm 11, Chrome)
1. npm ci from the lockfile for a fresh checkout. npm install was used initially.
2. npm run dev -- --host 127.0.0.1 --port 5176, then node tests/world/demo.mjs in another terminal. Passed Play click, F7 test ring, F8 test loss, R, Esc pause and resume at /?demo. F7/F8 are development-only.
3. npm run typecheck (also invoked by npm run build), npm test (6 passed), npm run build (passed, Vite warns about the Phaser-containing JS chunk around 1.24 MB minified / 345 kB gzip).
4. npm run test:browser after build. Playwright launches Chrome and Vite preview automatically. Passed both routes, choices, double washing, buyout, blur and resume, pickups, clatter, collision, ten retries, New Run and resize. Two keydown handlers, one RAF, one canvas and four character draws at spawn remained stable. This suite advances animation frames deterministically. See test-results/ for menu, bedroom, choice, kitchen, gate, result, hall and small screenshots. Checked 1280×720, 1366×768 and 390×844. npm run preview for manual production review.

### Remaining work and next agent, in order
1. Read docs/Permission_Denied_Master.md and docs/P1_World_and_Integration.md completely. Check git status -sb, git remote -v and git ls-remote origin. Do not overwrite another team's new base. Use the shared implementation revision below for integration. Future P1 commits and pushes require fresh approval.
2. From a clone with the approved P1 base, each teammate runs git fetch origin then git switch -c feat/household origin/P1 (P2) or git switch -c feat/interface origin/P1 (P3), substituting the agreed SHA for origin/P1 if necessary. Run npm ci and npm run dev. Preserve src/shared/types.ts and src/shared/config.ts (weekend, sampleView, balance, items, choices, cues, actors). P1 coordinates all contract or dependency changes. Do not overwrite teammates' paths.
3. P2 replaces only their re-export in src/sim/index.ts with createSim(config: Config, grid: Grid) returning step(frame: Frame): View and dispose(): void. Own src/sim/, tests/sim/, server/, api/director.ts and .env.example. Implement all real time, interactions, detection, AI, events and results locally. Gate uses nearest and clear reach. Check the tumbler by proximity. Use monotonic cue IDs per run with pos/radius. Send snapshots, cancel pending work on disposal, consume each action once and accept choice frames at dt 0. No browser secrets.
4. P3 replaces their re-export in src/ui/index.ts with mountUI(root: HTMLElement, send: (cmd: Command) => void) returning render(view: View | null, paused: boolean) and dispose(): void. Own src/ui/, public/ui/, public/audio/, tests/ui/, docs/demo/ and coordinated hosting settings. Null shows menu. P3 owns 1–3, accessible HUD, cue dedup by runId/id, mute and audio. The root uses pointer-events none so interactive descendants must enable pointer events. P1 owns movement/E/Esc/R and inserts the display prompt. Keep only one game loop.
5. Integrate P2 then P3 against the approved base, adapt tests/world/browser.mjs to real UI and outcomes, retire src/world/dev and fixture-only tests once both replacements land. Repeat master slice cases including live vision, caught vs timeout precedence, provider isolation and hearing. Run teammate playtests and freeze the verified release candidate for P3 before filming. No deployment, recording or live provider work has been performed.
6. Limitations are the stationary fixture and silent temporary UI, keyboard-only controls even at mobile widths, and the build size warning. Real family behaviour, dynamic suspicion, caught logic, final menus, mute, audio and release are pending teammate work. No known blocking P1 defects in the tested routes. Do not expand to stretch levels.

## Shared implementation revision and branch workflow
Implementation commit 09a20845bb579f393f196001bd98fb1a16f21ef3 is the common code baseline on P1. The next documentation-only commit adds these instructions. Both teammates should branch from that handover commit on origin/P1. Use git rev-parse origin/P1 after fetching to check the revision against the SHA sent by P1. Neither teammate needs to wait for the other.

Fresh checkout (Node 24, npm 11):

    git clone --branch P1 https://github.com/Kedhar155/The-Great-Indian-Escape.git
    cd The-Great-Indian-Escape

Choose only your own branch:

- P2 runs git switch -c feat/household
- P3 runs git switch -c feat/interface

Read docs/Permission_Denied_Master.md, the current status above, src/shared/types.ts and src/shared/config.ts. Use your own role brief separately if available. Run npm ci then npm run dev. P2 keeps the temporary UI. P3 keeps the temporary simulation. Do not edit src/world/dev, root dependencies or shared contracts on either feature branch. Coordinate changes with P1.

Run npm run typecheck, npm test and npm run build. Include role-specific tests and a manual run. The original browser test asserts mock-specific strings and timings. Report any changed expectations to P1. After committing your work, push only your own feature branch with git push -u origin HEAD and open a PR with P1 as the base. Include checks, known issues and any integration requests. If you lack write access, ask the repo owner for collaborator access. Keep main unchanged until the team reviews the combined build.
