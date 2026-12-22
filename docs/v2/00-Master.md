# Permission Denied | The Great Indian Escape 2.0
## Game design and integration agreement

Start each workstream with this file and its own brief. These are proposed specifications for future implementation. They supersede the old one-apartment scope for v2. Keep the existing game runnable throughout migration.

| Owner | Read next | Owns |
|---|---|---|
| P1 | [House and integration](01-World.md) | Geometry, original art, input, shared interfaces, runtime, integration |
| P2 | [Household and gameplay](02-Simulation.md) | Rules, NPCs, stealth, scenarios, seeded variation, balance |
| P3 | [Player experience](03-Experience.md) | Campaign interface, HUD, audio, dialogue presentation, saves, playtests |

## What a great run feels like

Saturday, 5:30 PM. Arjun is waiting outside. You need your wallet from the laundry and your shoes from the front hall. Appa is reading beside the shoe rack. You tell him you're getting water. The mixer starts. Do you risk grabbing your shoes while he can't hear you, or fill a glass first so your story holds up? You take the shoes. Amma notices, calls upstairs, and Appa remembers what you said. You cut through the utility room before he reaches the landing. The side gate is clear. Then the dog starts barking.

Players should lose because they can name a decision they'd change. Give every serious threat a readable warning, a response and a consequence. Keep the comedy rooted in ordinary family life. No arbitrary instant catches, hidden dice rolls deciding dialogue, or family members who magically know where you are.

## First playable target

Build **The Weekend on Normal** first, directly accessible in development. One complete run from bedroom to street, all four areas, five active characters (Amma, Appa, sibling, watchman, dog), three exits or approaches (permission, covert main gate, side gate), two conflicting errands, one remembered excuse, one distraction, one hiding place, one timed event and fully working results and retries. Include the entire route through the compound. Prove this is fun before multiplying scenarios.

Current baseline is a fixed 24×16 apartment, one Weekend/Medium entry, flat coordinates and mostly fixed starts. Keep Phaser 3, Vite, TypeScript, the current pixel characters and camera language, one simulation clock and DOM overlay. Check actual movement against the live camera before changing key hints. No new engine, backend or external AI required.

## House plan

The four areas are connected parts of one continuous timed run. Campaign chapters change the situation. Changing floors never resets the household.

| Area | Named playable spaces | Decisions |
|---|---|---|
| First (7) | Bedroom, study, parents' room, sibling's room, bathroom, guest room, landing | Obtain belongings, stage fake studying, choose stairs or roof |
| Ground (8) | Living room, dining room, kitchen, pooja room, grandparents' room, utility, veranda, backyard | Cross watched hall or take noisy service route |
| Terrace (4) | Clotheslines, water tank, storage, neighbour landing | Long detour with cover and an exposed crossing |
| Compound (5) | Parking, garden, watchman's booth, main gate, side gate | Time the last crossing or produce permission |

24 spaces. Street is the victory boundary. Connect first landing ↔ living room, study ↔ utility via service stairs, landing ↔ terrace storage, neighbour landing ↔ parking by external stairs, veranda ↔ booth approach, backyard ↔ garden. Secure the terrace shortcut with a visible latch requiring the spare key. Both gates still matter. Loops, landmarks and sight breaks give each space a purpose. No blind arrival into unavoidable detection.

## Rules of play

- Use WASD/arrows, Shift run, C crouch, E interact, 1–3 choices, Esc pause, R retry at results. Player can inspect destination and requirements before using E. Pause freezes all timers. Dialogue runs on game time with a visible response window and a neutral timeout. Keep menu reading outside the clock.
- Weekend starts at 17:30 and ends at 17:45 game time. Initial Normal budget 300 real seconds, adjusted after route timing. Show actual time left. The deadline, lost trust and exposure create pressure together.
- Weekend requires a ticket from the wallet or confirmed help from Arjun, and crossing a gate. Wallet starts in laundry or study with a clue. Asking Arjun costs 30 seconds and requires the phone. Shoes avoid a watchman question but increase noise. Permission clears a routine gate check only. No universal win button.
- Permission route requires washing the lunchbox, earning trust (40 → 60), asking Amma and keeping the promised errand. Covert main gate requires a gap in observation. Side gate requires the spare key and a way past the dog. All three still require the ticket condition. Show missing requirements at the gate.
- Add later routes through terrace, noisy garage shutter into parking, delivery diversion and sibling conspiracy. Add phone retrieval, changing clothes, silent mode, biscuits, slippers and alternative excuses gradually. Each benefit carries a cost in time, noise, money or credibility.
- Household alert is separate from individual suspicion. At 0 normal routines, 21 investigate, 41 question, 61 search, 81 guard exits, 100 busted. Quiet reduces suspicion, while witnessed facts persist. Only witnessed incidents or delivered reports raise shared alert. Preserve an escape opportunity during lockdown.
- When caught, name the observer, evidence and one actionable alternative. On a tie resolve capture, then deadline, then exit. Freeze results exactly once. Retry keeps the seed and changes run ID. New Run changes both. Return to control within two seconds on a warm retry.
- Same seed, chapter, difficulty and timed inputs reproduce the run. Vary patrol offsets, object slots, locks, visitor and event timing within validated bounds. Keep architecture stable. Provide clues for moved items. Never depend on an optional random event to win.

## Campaign

Win on any difficulty to unlock the next chapter. Keep every unlocked chapter replayable. Difficulty is independently selectable. Names in backticks are stable IDs.

| # | Chapter | Distinct playable change | Completion |
|---|---|---|---|
| 1 | Home Alone-ish `home` | Amma and sibling, guided short route, open side gate | Reach Arjun with college ID |
| 2 | The Weekend `weekend` | Full house and compound, competing errands | Meet ticket and exit rules above |
| 3 | The Relative Invasion `invasion` | Chithi reports sightings, Paati requests help, guest room occupied | Recover phone and leave before tea |
| 4 | The Results Have Been Published `results` | Appa starts searching, study decoy buys time | Collect marksheet and reach tuition pickup |
| 5 | The Family Function `function` | 15 people including background guests, shifting crowds, deliveries | Retrieve gift bag and catch ride |
| 6 | The Midnight Escape `midnight` | Sleep, darkness, creaky stairs, power cut and phone noise | Retrieve keys and cross gate without waking the household to full alert |
| 7 | The Great Indian Wedding `wedding` | Original venue with dressing rooms, stage, catering lane and parking | Collect invitation and reach departing car |

## Balance and evaluation

| Display / internal ID | Weekend seconds | Sight in tiles | Suspicion multiplier | First-clear target on first try |
|---|---:|---:|---:|---:|
| Easy / easy | 360 | 4 | 0.7 | 50–60% |
| Normal / medium | 300 | 5 | 1 | 20–30% |
| Hard / hard | 245 | 6 | 1.3 | 5–10% |
| Indian Parents / parents | 210 | 6 | 1.5 | 1–3% |

These are starting hypotheses, not measured results. On harder settings tighten response windows, increase hearing and search persistence, reduce exact cone detail while retaining facing and sound warnings. Record chapter, difficulty, seed, route, elapsed time, cause and attempts to first win locally during testing. Separate fresh players from repeat runs. Report counts with percentages. Small samples cannot validate rare wins. If losses cluster at one doorway, fix the warning or route before tuning the clock.

## Shared contract for parallel work

P1 publishes a small common base first. P2 and P3 can immediately build independent test cases and fixtures from this section. Use separate worktrees or clones from the same base, branches codex/v2-world, codex/v2-sim and codex/v2-ui. Only P1 edits shared files. Request changes with a producer example and a consumer test. Merge the common base into each branch before connecting modules.

Keep existing createSim, mountUI, Config, Frame, View, Command and nextRun entry points. Add the following definitions in src/shared/v2.ts and extend existing types in src/shared/types.ts. During migration optional fields mean legacy behaviour. Require the v2 fields in the integrated campaign via a type guard. Keep legacy fixtures compiling. Do not maintain three copies of these types.

```ts
type Area = "first" | "ground" | "terrace" | "compound" | "venue"
type Place = Point & { area: Area }
type Link = { id: string, from: Place, to: Place, requires?: string }
type Site = { id: string, kind: string, at: Place, label: string }
type House = {
  floors: Partial<Record<Area, Grid>>
  links: Link[]       // directed, include return links
  sites: Site[]       // authored candidate slots
  start: Place
}
type Task = { id: string, label: string, done: boolean, optional: boolean }
type Outcome = {
  won: boolean, cause: string, observer?: string, route?: string,
  elapsed: number, lies: number, bribes: number, distance?: number
}
type RunInfo = {
  area: Area, player: Place, household: number, tasks: Task[],
  sites: Site[], hidden: boolean, answerSeconds?: number,
  outcome?: Outcome
}
```

- Extend Level and Difficulty per tables. Grid.house? supplies House on the root grid only. Each floor Grid is local. Frame.area?, Actor.area?, View.run? (RunInfo) and alert.area? carry area context. Add Action variants {type:"use", id:string} and {type:"travel", id:string}. IDs use stable names such as wallet.study, stairs.main.down and gate.side. P1 exports the ID catalogue and shared fixture. Keep old interact actions for legacy only.
- P1 proposes legal local movement in Frame.player each tick. P2 owns accepted position, validates actions and commits travel in View.run.player. P1 reads it back before the next tick. Never interpolate between floors. P2 supplies active sites, actor states, prompts and task truth. P1 selects nearest reachable candidate using shared helper (same area, line clear, within 1.5 tiles, distance then ID). P2 rechecks against live state. One E edge triggers one action.
- P3 sends existing start with selected Config. P1 creates fresh run IDs and handles pause, retry and new. Add Command {type:"menu"} for returning to chapter selection. P3 reads View only, deduplicates alerts by runId and id, and persists wins once. P2 emits cue keys step, clatter, spotted, deal, betrayal, permission, win, loss, travel, report, bark, ring, search. Off-floor cues need explicit audible alerts. Gameplay never depends on audio playback.
- Fixture W42 uses Weekend, medium, seed 42, bedroom start, laundry wallet, study key, dog in garden and watchman at booth. Include snapshots for entry, stairs, timed question, alert 61, side gate failure, caught and win. Keep test fixtures out of release menus.

## Delivery order and acceptance

1. **P4** P1 lands common types and W42 data, then greybox house. P2 works on deterministic simulation against tiny grids. P3 works from snapshots. All three can proceed together.
2. **P5–P6** Integrate cross-floor pursuit, inventory, objectives and UI in Weekend. P1 runs production browser checks with actual P2 and P3. Fix the slice before campaign expansion.
3. **P7** Deliver chapters in order, with P1 maps and actors, P2 scenarios and P3 unlocks and introductions. Expose only complete chapters.
4. **P8** Tune from playtests, polish original art, sound and comedy, verify performance and accessibility. Retire temporary adapters after integration.

Use Node 24, npm ci, npm run typecheck, npm test and npm run build. P1 also runs npm run test:browser. Verify all three Weekend approaches, capture, timeout, floor returns, denied travel, pause, ten retries and a new seed. Check 1280×720, 1366×768 and 390×844 with physical keyboard. Each owner reports files, tests, known issues and reproduction seeds in their handoff. No deployment or publication is part of these briefs.
