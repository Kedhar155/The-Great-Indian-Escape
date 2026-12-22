# Permission Denied — The Great Indian Escape 2.0

**[Play The Great Indian Escape online](https://the-great-indian-escape.vercel.app/)**

A local, single-player isometric stealth game. Get past a joint family, a watchman and a dog while Arjun waits outside. The game uses a physical keyboard and a mouse or keyboard for menus.

## Play

Use Node 24 and npm 11. Run `npm ci` on a clean checkout, then `npm run dev` and open the printed URL. Choose Play, select an unlocked chapter and difficulty, then Continue to Arjun. Time starts when you enter the world. No query parameters are needed.

| Keys | Action |
|---|---|
| W A S D or arrows | Move along tile axes ↗ ↖ ↙ ↘ |
| Shift / C | Hold to run / crouch |
| E | Use the nearest marked object, talk, travel, hide or leave cover |
| 1–3 | Answer before the countdown expires. The world keeps moving |
| Esc | Pause / resume. Focus loss pauses until explicit resume |
| R | Retry from results with the same seed |
| Tab, Enter, Space | Focus and activate menu buttons |
| Up / Down | Select a title action |

Gold markers identify interactions. Turquoise markers lead between areas. Walk up to the object and check the E prompt before committing. Break sight behind solid furniture. Rings show noise before wall attenuation. Quiet lets suspicion fall, but reports can still arrive. Slippers halve footstep noise. Slow down before attempting a covert exit after sprinting across the compound.

## Campaign

A win on any difficulty opens the next chapter. Previous wins, best times per difficulty, volume, mute and reduced motion persist in browser storage for the same origin. Private windows or different ports have independent progress. When storage is blocked the session uses memory. New Run changes the seed. Retry changes only the run ID. Menu starts use seed 42.

| Chapter | Mission |
|---|---|
| Home Alone-ish | Take the ID at the bedroom desk. Go downstairs to the veranda, then through the booth approach to Arjun at the open side gate. |
| The Weekend | Get the wallet from the clue location or retrieve the phone in the parents’ room and call Arjun for 30 seconds. Cross a street gate. |
| The Relative Invasion | Recover the phone and beat tea time while Chithi can report you. |
| The Results Have Been Published | Take the marksheet to tuition pickup. Use the study textbook to distract Appa. |
| The Family Function | Find the gift in the guest room and cross a crowded veranda. Use the delivery to occupy the guard. |
| The Midnight Escape | Retrieve the hall keys and leave quietly. Stairs creak, the phone rings and the power fails. |
| The Great Indian Wedding | Collect the invitation on stage and reach the departing car in venue parking. |

For permission in Weekend, wash the bedroom lunchbox at the kitchen sink, ask Amma and promise to be back by seven. Get shoes near the veranda or be ready to show permission. For a covert main exit, watch the patrol and cross unseen. For the side gate, collect the study key and avoid the dog or use biscuits. The same key opens the terrace latch. Only the street gate interaction counts as leaving the house.

Easy, Normal, Hard and Asian start with 360, 300, 245 and 210 real seconds respectively. Harder modes sharpen hearing, increase suspicion and reduce cone detail. Settings are available at the title and during pause.

## Build and verify

```sh
npm run typecheck
npm test
npm run build
npm run test:browser
npm run test:world
node tests/ui/v2-browser.mjs
node tests/ui/difficulty.mjs
npm run preview -- --host 127.0.0.1 --port 5187
```

Build produces static `dist/` for HTTP serving at the origin root. Production browser tests require a fresh build. Both journey suites use Playwright with installed Chrome (or set BROWSER_CHANNEL to msedge), isolated saves, keyboard inputs and a controlled animation clock. Screenshots are under ignored `test-results/integrated-*.png`. The final performance sample uses native animation frames. No backend, accounts, analytics or remote asset requests are needed.

See [integration handover](V2_INTEGRATION_HANDOVER.md) and [release checks](docs/demo/V2_RELEASE_CHECKLIST.md). Older handovers describe historical builds.
