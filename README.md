# Permission Denied — The Great Indian Escape

A local, keyboard-driven Phaser 3 prototype of The Weekend. Play one pyjama-clad student trying to get out of a Tamil household before 5:45 PM. The family and interface are temporary fixtures while P2 and P3 integrate.

## Run on Node 24

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Enter starts the clock. Add `?demo` for Chithi’s buyout two seconds after hiring the sibling. Development demo only — F7 generates a test clatter and F8 forces a test loss.

| Keys | What they do |
| --- | --- |
| W A S D or arrows | Follow the tile axes. W goes up-right, A up-left, S down-left and D down-right. |
| Shift / C | Hold to run / crouch |
| E | Use nearest reachable target |
| 1–3 | Choose the numbered answer |
| Esc | Pause or deliberately resume after focus loss |
| R | Retry a finished run with the same seed |

Look for paired gold posts at each opening. From the bedroom, walk D past the lunchbox to the guest room. Go one tile S to line up with the kitchen, then D. The sink sits near the back counter. Go through the kitchen’s front opening to reach the entry. Alternatively take the bedroom’s front opening to the hall and pass the sofa to reach the entry through the gap near the shoe rack. Press E near the gate.

## Check

```sh
npm run typecheck
npm test
npm run build
npm run test:browser
npm run preview
```

Browser checks start a local Vite preview of the last build, require installed Chrome by default, and write screenshots under ignored test-results/. For Edge set BROWSER_CHANNEL to msedge. The fixture assertions will need updating with the final simulation and UI. Read [the handover](PROJECT_HANDOVER.md) for integration and limitations.
