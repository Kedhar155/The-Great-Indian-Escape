# Permission Denied — The Great Indian Escape

Saturday, 5:30 PM. Arjun is waiting outside. You have three real minutes to get from your bedroom to the apartment gate before 5:45 PM. Play **The Weekend** on Medium as one pyjama-clad student.

## Run locally

Use Node 24 and npm 11. From the project directory run

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Choose Play, read the messages, then choose Enter Bedroom to start the clock. Use a physical keyboard, including at phone widths.

| Keys | Action |
| --- | --- |
| W A S D or arrows | Follow the tile axes. W ↗, A ↖, S ↙, D ↘ |
| Shift / C | Hold to run / crouch |
| E | Interact once with the nearest reachable target shown |
| 1–3 | Choose a response |
| Esc | Pause or resume. Losing focus pauses automatically |
| R | Retry the same seed from results |
| Tab, Enter, Space | Focus and activate buttons, including mute and New Run |
| Up / Down | Select a title menu item |

Use Settings or Pause for volume and reduced motion. New Run changes the seed for local event tie-breaks. The apartment stays fixed.

## Find a way out

Watch the gold posts at openings. The yellow triangle marks usable objects. Cones show sight, rings show noise before wall attenuation, and the meter reports the most suspicious observer. Normal walking is fine outside the entry. Running or crouching in sight attracts attention. Break sight for four quiet seconds to begin recovering.

* **Kitchen** — Walk D past the lunchbox into the guest room. Take one tile S to line up with the kitchen opening. Go around the mixer and follow the opening near the sink into the entry. Slippers halve footstep radius. The mixer halves it again in the kitchen for eight seconds.
* **Permission** — Pick up the lunchbox, wash it in the kitchen and ask Amma. Washing once raises trust from 40 to 60. Wait for the correct prompt if Amma stands near the sink. Promise to return by seven.
* **Hall** — Take the bedroom opening near the slippers. Avoid the tumbler, use the sofa for cover, then cross toward the shoe rack. The sibling can distract Appa for ₹30, but a better offer or a loud crash can interrupt the deal.

Press E near the gate with permission or out of sight. A witnessed attempt without permission raises suspicion. Getting caught takes priority over the deadline, then the exit. A message after a win leaves the result intact.

## Verify and serve the release

```sh
npm run typecheck
npm test
npm run build
npm run test:browser
npm run preview
```

The browser suite starts Vite preview on loopback and uses installed Chrome. For Edge set BROWSER_CHANNEL to msedge. Screenshots are written under ignored test-results/. Rebuild before testing changed code. Development only, append `?demo` to reserve an early Chithi visit after hiring. Production always uses ordinary event rules.

Serve the contents of **dist/** over HTTP at the site root. Audio, portraits, icons and original isometric artwork are local. The director runs entirely in the browser. No accounts, provider requests, keys, environment files or server functions are required. Local play works without internet once installed. A hosted copy still needs its static assets served.

See the [demo](docs/demo/DEMO_SCRIPT.md), [release checklist](docs/demo/RELEASE_CHECKLIST.md) and [integration handover](PROJECT_HANDOVER.md).

## V2 world development

Use Node 24 and the same install as above. Run `npm run dev`, append `?world=weekend` to the local URL and choose Play, then Enter Bedroom. This development harness uses a fixed seed of 42, static actors, a timed test question and direct gate results. It exercises geometry and input while the campaign simulation and UI are in development. The default game and release still use the original Weekend rules.

Follow the turquoise markers with E. From the bedroom go D into Study for the spare key and service stairs. Go S through the bedroom door to the landing for main stairs or roof access. The external roof stairs require the key. In the living room head towards the veranda for the front approach, or through the kitchen and utility to reach the backyard. Use the wardrobe from the tile immediately behind it. The compound road marks the two exit boundaries.

Other development views include `?world=midnight`, `?world=function` and `?world=wedding`. Run `npm run test:world` for Chrome development journeys. See [P1 V2 handover](P1_V2_HANDOVER.md) for the integration boundary and remaining acceptance work.
