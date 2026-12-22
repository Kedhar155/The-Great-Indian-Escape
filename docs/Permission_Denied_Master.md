# Permission Denied

**THE GREAT INDIAN ESCAPE**

> Every household is a fortress. Every sibling has a price.

Saturday, 5:30 PM. Your friends are waiting outside. You’ve told them you’re two minutes away. You’re still in your bedroom wearing pyjamas.

You have 15 minutes to reach the apartment gate. Amma is in the hall, Appa is watching the news and someone just put six extra pairs of slippers outside the front door.

### The real problem

You want to see your friends. Your family wants to know where you’re going, when you’ll be back and why yesterday’s lunchbox is still in your bag. Every minute spent explaining is a minute your friends spend waiting.

### What the player does

| Step | Details |
|---|---|
| 01   Scout | Explore a freely connected home, listen to conversations and locate your wallet, shoes and keys. |
| 02   Make a plan | Choose a route, recruit a sibling, finish a chore or negotiate permission. |
| 03   Improvise | A doorbell, a betrayal or one steel tumbler can change the whole plan. |
| 04   Get outside | Reach the gate before time runs out. Your choices affect the next outing. |

### The joke

Treat a Saturday outing with the gravity of an international espionage operation. Give a falling tumbler slow motion, an orchestral score and the full attention of everyone in the building.

> The best possible ending? Your parents give you money for the outing.

## Start here • Prototype v0.1

**Permission Denied — The Great Indian Escape** is a single-player browser stealth comedy set in a Tamil household. This is a design and build brief. Nothing in it asserts that features have already shipped. The numbers below are proposed starting values for playtesting.

Give each coding agent this entire file plus exactly one role file. P1 owns the house and game runtime, P2 the family simulation and AI, P3 the interface, sound and release. The prototype rules and shared contract below take priority over the larger campaign catalogue. Record agreed changes here before changing an interface.

| Read first | Purpose |
|---|---|
| [Prototype rules](#prototype-rules) | The smallest complete game to build together |
| [AI design](#ai-design) | Local decisions, optional model calls and adaptive worlds |
| [Shared contract](#shared-contract) | Exact boundaries between the three workstreams |
| [Playable slice tests](#playable-slice-tests) | Shared acceptance checks before adding features |
| [The house is the map](#the-house-is-the-map) | Art direction, cast, items and interaction catalogue |
| [Seven levels of freedom](#seven-levels-of-freedom) | Campaign, modes, endings and sample playthrough |
| [Submission and demo](#submission-and-demo) | Handoff and Devpost copy |

### Team handoff

- [P1 • House and integration](P1_World_and_Integration.md)
- [P2 • Simulation and AI](P2_Household_and_AI.md)
- [P3 • Interface and release](P3_Interface_and_Release.md)

**Suggested cadence from the first shared commit.** In the first 20 minutes, P1 freezes the types, P2 prepares decision tables and P3 creates mock screens. Within 90 minutes, connect movement, one observer and the HUD. Then test both outcomes, add the betrayal and do a team playtest. Freeze features by 4:30 PM IST if possible. Reserve the remaining time for fixes, recording and submission. If behind, cut generated content, extra scenarios and provider calls before cutting the second route or reset.

## Prototype rules

**First milestone.** One compact, freely walkable apartment. One Saturday outing. One fixed protagonist. Build the medium version of The Weekend first. Allow clean stealth, a negotiated exit, betrayal, discovery, late failure and immediate retry. The first run must be fun with no network access. The player should understand what caused a loss and see another route worth trying.

**Second milestone.** Reuse the map for Home Alone-ish and The Relative Invasion. Add Easy and Hard, event variety, optional model direction, sound polish and achievements only after the base loop passes. Save the wedding hall, generated floor plans, online competition and alternate modes for later. Never leave inert menu buttons for planned content.

### Map, movement and presentation

Use a logical 24 × 16 tile plane. Origin is top left, x increases right, y down. Render in the isometric pixel-art style where practical. A clean top-down version is a valid first milestone. Use the same walkable grid for collisions, sound sources, movement and NPC routes.

| Area | Tile bounds inclusive | Key objects |
|---|---|---|
| Bedroom | x 0–7, y 0–6 | Spawn (3,3), lunchbox (5,3), slippers (2,5) |
| Guest room | x 8–15, y 0–6 | Sibling (11,4), Chithi’s later entry point |
| Kitchen | x 16–23, y 0–6 | Amma (19,4), sink (21,2), mixer (17,4) |
| Hall | x 0–15, y 7–15 | Appa (10,10), TV (14,10), sofa x 7–9 at y 11, tumbler (6,9) |
| Entry | x 16–23, y 7–15 | Shoe rack (17,12), gate (22,13) |

Treat boundaries as blocked edges. Leave openings between bedroom and guest at y 3, guest and kitchen at y 4, bedroom and hall at x 4, guest and hall at x 12, kitchen and entry at x 20, hall and entry at y 13. Permit movement from both sides. The kitchen route and hall route must both work. Add a balcony later. Keep interaction positions accessible from an adjacent tile.

WASD or arrows move, Shift runs, C crouches, E interacts, 1–3 choose responses, Esc pauses and R retries from results. Normalize diagonals. One press means one interaction. Show the nearest usable target with its effect. Use icons plus words for suspicion, alert, sound and cover. Support keyboard-only play and a mute toggle. Stop the clock and clear held keys on focus loss. The browser must never scroll while playing.

### One run

1. Read Arjun’s message and start the clock on Play. 180 seconds represent 5:30–5:45 PM. Begin with ₹70, college ID, biscuits, 12% phone battery, trust 40, suspicion 0 and no permission. Battery is flavour for v0.1.
2. Pick up slippers to equip them. Choose a route. The lunchbox is optional for sneaking. Interact at the sink while carrying it to complete the chore once, gain 20 trust and remove 15 suspicion from each observer.
3. Ask Amma for permission. Offer a destination and return time through a preset choice. At trust 60 or above after washing up, she agrees. Otherwise she tells you what is missing. Failure to qualify must never consume the item or block another attempt.
4. Hire the sibling once per run. Display the ₹50 demand and ₹30 counteroffer. The counteroffer buys a 10-second diversion that turns Appa towards the guest room. On a relative visit, Chithi’s ₹100 offer can end it early. Announce the reason immediately. A timed-out contract cannot be betrayed retroactively.
5. Walk into the tumbler to trigger a single clatter. Flash the ring, show who heard it, slow the animation briefly and restore control. Avoid freezing input during danger. The mixer runs for 8 seconds when switched on.
6. Press E at the gate. Permission succeeds immediately unless already caught or late. Without it, slip out if nobody currently sees you. If watched, add 20 suspicion to each witness once per attempt and show how to recover.
7. Resolve in this order each tick: Family Meeting at 100, missed deadline at zero, then eligible exit. Freeze the first result. Record ending, time, peak suspicion, money and one causal tip. A cancellation gag follows a win without taking it away. Retry uses the same seed and resets the entire run. New Run chooses another seed.

### Proposed balance

| Setting | Real seconds | Vision distance | Suspicion gain multiplier |
|---|---:|---:|---:|
| Easy | 240 | 4 tiles | 0.7 |
| Medium | 180 | 5 tiles | 1.0 |
| Hard | 135 | 6 tiles | 1.3 |

Start with walking 3, running 5 and crouching 1.5 tiles per second. Emit footsteps every tile with radii 2, 4 and 0.5 respectively. Slippers halve those values. Mixer halves footstep radii in the kitchen. The tumbler radius is 8. A solid wall cuts hearing radius in half. One sound produces at most one reaction per observer.

Ordinary movement is allowed. Unauthorised running or crouching in sight adds 8 points per second, visible hovering in the entry adds 12 per second, and hearing a clatter adds 25 once. Use the highest continuous rate when several apply. Apply difficulty to gains only. After four quiet seconds, lose 3 points per second. Clamp to 0–100. Show the maximum individual score as household suspicion. Keep peak suspicion separately. Permission stops entry-related gains. The sibling is an ally, not an observer.

Prototype result labels are The Responsible Child for a permitted exit, The Ghost for a zero-peak escape, The Great Escape for any other successful sneak, The Prisoner for Family Meeting and Too Late for timeout. The Great Escape and Too Late are additional prototype labels. Show betrayal as an event even if the run ultimately succeeds.

## AI design

### Local household behaviour

P2 runs the household in the browser. It should keep working when the provider is unavailable. Every 0.1 seconds, update each relative’s routine, field of view, memory and current goal. Use a 90-degree vision cone, distance and a grid ray blocked by walls and tall furniture. A crouch behind the sofa breaks sight. Turning the corner hides you but does not erase a witness’s memory.

Each relative stores position, facing, routine, goal, mood, relationships, individual suspicion, last observation, source of information and time. Start with routine, investigate, question, distracted and return states. React to direct sight or sound, investigate the last known location for three seconds and return if nothing new occurs. Route around obstacles using the walkable grid. Never follow an unseen player’s true position. A witnessed exit attempt outranks routine. A diversion redirects attention until a loud clatter interrupts or the contract expires.

- Amma alternates between the sink and kitchen opening. She remembers your promise. Later, missing slippers and repeated explanations can trigger a check.
- Appa faces the TV and periodically checks the hall. Show a head turn before changing his cone. Cricket can hold his attention.
- The sibling waits in the guest room and actively moves to distract Appa during a contract. Track price, loyalty and past promises in later runs.
- Chithi enters only on a valid visit. She can report what she actually witnessed. Pass the observation and timestamp, never perfect knowledge. Later, contradictory destination claims can start Family WhatsApp.
- A replay should show a cause. For example, “Appa heard the tumbler and checked the hall.” Avoid unexplained detection, teleports or invisible difficulty increases.

### The director

At each eligible decision, generate a legal shortlist locally. Score events from pressure, elapsed time, previous events and player habits. Use seeded tie-breaking. Wait at least 25 seconds between events, allow at most two per first run, and never interrupt a choice, result or the first 15 seconds. Demonstrate three events first.

| Event ID | When it makes sense | Local effect |
|---|---|---|
| relative_visit | Chithi absent, busy sibling and enough time left | Chithi enters at the guest opening. A live contract may be bought out. |
| cricket | Appa present, suspicion above 60 or a difficult recovery | Appa watches the last ball for 8 seconds. A contract remains on its own clock. |
| chore_reminder | Chore pending and idle for 12 seconds | Amma calls out about the lunchbox. Highlight it or the sink for 5 seconds. |
| none | No fair option | Leave the household alone. |

For a repeatable demo, a dedicated local fixture forces the next eligible visit two seconds into a paid diversion, bypassing the initial timing gate only in that fixture. Disable live suggestions there. Normal play keeps the timing rules. Record the event, evidence and reason for debugging. Never count a fabricated model response as a live call.

### Optional generative layer and API keys

Proposed provider: Gemini, using one server-side key named GEMINI_API_KEY and a configurable GEMINI_MODEL. These names are a project convention. P2 owns the model adapter. P3 configures the deployment environment. P1 never needs a key. No other paid service is required for the prototype.

1. The browser sends a small, synthetic game summary to POST /api/director at an eligible event window. Include only run ID, decision ID, seconds left, pressure band, tactics, allowed event IDs and locale. No real family information, chat logs or personal identifiers.
2. The server validates the request, caps payload size and request frequency, and reads the provider key from server environment variables. Keep local secrets in an ignored environment file. Commit placeholder names only. Never expose a key in browser configuration, a public repository, logs or a demo video.
3. Ask the model to pick one allowed event and propose a short English or Tamil-English quip. Suggested instruction: “You direct a playful Tamil household comedy. Give the player a fair, recoverable complication or a breather. Choose one supplied event ID. Reply with JSON only. Keep the line family-friendly and under 90 characters.”
4. Validate the response server-side and again against current game state in the browser. Render text as text. Reject invalid IDs, stale decisions, excessive text and values outside the schema. The model cannot write money, detection, movement, map geometry, permission or the final result.
5. Set a 1.5-second deadline. Keep movement live. Missing key, static-only deployment, timeout, provider error, malformed output or no legal event uses the local scorer. Apply each decision once. Show local or live source only in the diagnostic view.

Example request and valid response:

~~~json
{"runId":"r7","decisionId":2,"secondsLeft":84,"pressure":"high","tactics":["sprint"],"allowed":["cricket","none"],"locale":"en-IN"}
~~~

~~~json
{"runId":"r7","decisionId":2,"event":"cricket","line":"Six needed off the last ball. Appa has left this dimension."}
~~~

### How the world grows

For later runs, store anonymous local counts of favours, route preferences, outcomes and kept promises. Repeated reliance on a sibling can raise the next quoted price. Show the increased quote before hiring. Returning on time can improve next-day trust. Provide a clear reset. Restarting the same attempt never changes the seed or price.

Build a library of authored room templates with door sockets, interaction points, art and collision data. Choose a household theme, weather, schedules, furniture, relative roster and possible objectives from the seed. A model can suggest a theme or named template combination. Validate reachability of the gate, sink and essential items with a flood fill. Reject blocked spawns and impossible missions. Fall back to the fixed apartment after bounded retries. Populate unseen rooms as the player approaches. Never rearrange a room already visited. Daily Escape freezes layout and event order for everyone and disables personalised changes.

## Shared contract

Proposed stack for an empty repo: Vite, TypeScript, Phaser 3 for the world, HTML/CSS for overlays, Vitest for logic and an optional serverless endpoint. If a working stack already exists, preserve it and adapt these boundaries. Use one lockfile and one game loop. No login, hosted database or live key is required to play.

| Owner | Exclusive files | Stand-in while waiting |
|---|---|---|
| P1 | Root scaffolding, package files, index.html, src/main.ts, src/shared/, src/world/, public/world/, tests/world/ | Stationary actors and plain text controls |
| P2 | src/sim/, api/director.ts, server/, tests/sim/, .env.example | Tiny open grid with a sofa and two observers |
| P3 | src/ui/, public/ui/, public/audio/, tests/ui/, docs/demo/, deployment settings | Four static snapshots plus a local command recorder |

P1 creates the common interfaces and empty integration stubs first. Give each owner their paths on the shared base before branching. P1 owns shared edits and dependency additions. P3 proposes hosting configuration changes to P1 for root config files. Never commit secrets. Use branches feat/world, feat/household and feat/interface. Review before merging. A new agent should read the repository instructions, inspect status and preserve uncommitted work. Avoid editing a teammate’s files to solve a temporary integration issue.

~~~ts
type Point = { x: number; y: number }
type Level = "home" | "weekend" | "invasion"
type Difficulty = "easy" | "medium" | "hard"
type Config = { runId:string; seed:number; level:Level; difficulty:Difficulty; demo:boolean }
type Target = "slippers"|"lunchbox"|"sink"|"mixer"|"tumbler"|"gate"|"amma"|"appa"|"sibling"|"chithi"
type Action = {type:"interact"; target:Target} | {type:"choice"; id:string}
type Frame = {dt:number; player:Point; gait:"idle"|"walk"|"run"|"crouch"; actions:Action[]}
type Grid = { spawn:Point; objects:Partial<Record<Target,Point>>;
  stepOK:(from:Point,to:Point)=>boolean;
  blocked:(a:Point,b:Point,kind:"sight"|"sound")=>boolean;
  roomAt:(p:Point)=>string }
type Actor = {id:string; pos:Point; facingDeg:number; state:string; suspicion:number}
type View = {runId:string; phase:"playing"|"choice"|"result"; left:number;
  cash:number; trust:number; suspicion:number; peak:number; permission:boolean;
  items:string[]; actors:Actor[]; objective:string; prompt:string;
  choices:{id:string;label:string}[]; alerts:{id:number;text:string;cue:string;pos?:Point;radius?:number}[];
  ending:string|null; tip:string}
type Command = {type:"start";config:Config}|{type:"choice";id:string}
  |{type:"pause"|"resume"|"retry"|"new"|"mute"}
~~~

- **P1 → P2.** Import createSim(config,grid) from src/sim/index.ts. It returns {step(frame):View, dispose():void}. P1 sends seconds at fixed 1/60 steps, one player position in tile units, and consumed actions once. P2 accumulates its own 0.1-second thinking interval. Movement, camera and rendering stay in P1. Coordinates use tile centres at integers. Facing 0° points right, increasing clockwise.
- **P2 → P1.** Return read-only snapshots. P2 owns time, money, inventory, interaction validity, alert IDs, actor positions, choices, events and terminal outcomes. Check interaction range of 1.5 tiles and clear reach. Trigger the tumbler by proximity within 0.6 tiles. Use a short, nonblocking alert history with monotonic IDs per run. Ring cues use pos and radius. Dispose cancels pending calls.
- **P1 ↔ P3.** Import mountUI(root,send) from src/ui/index.ts. Return {render(view:View|null,paused:boolean):void,dispose():void}. Null shows the menu. P1 passes a fresh runId on every start or retry. P3 sends commands only and plays each cue once per runId and alert ID. P1 supplies an interaction hint in a display copy of prompt when no dialogue is open. Keys 1–3 belong to P3. Esc, E, R and movement belong to P1.
- **Pause and dialogue.** In pause, stop stepping. In choice, lock movement and send dt 0 until a valid response. Offer a cancel choice. In result, stop stepping and show Retry and New Run. Ignore asynchronous replies after disposal. For restart, reset player, simulation, input, pending requests, overlays and audio together.
- **Shared vocabulary.** Item IDs: college_id, biscuits, lunchbox, slippers, washed. Cue IDs: step, clatter, spotted, deal, betrayal, permission, win, loss. Choice IDs: hire, decline, promise, cancel. Actor IDs are amma, appa, sibling and chithi. The weekend fixture uses seed 42. Render one sound circle per cue, using the unoccluded radius. The UI remembers the selected duration from the initial config. The same IDs must appear in mocks and production. An optional provider response never changes this contract.

## Playable slice tests

| Case | Setup and expected outcome |
|---|---|
| Clean route | Walk via guest room and kitchen during a patrol gap. Gate works unseen, with no purchase required. |
| Negotiation | Collect lunchbox, wash twice, ask Amma, promise a return time. Trust stops at 60. Exit in view and win. |
| Betrayal | Use demo fixture. Hire once, cash becomes ₹40. Visit ends diversion once and shows the ₹100 explanation. |
| Hearing | Behind the sofa, sight is blocked. Trigger a nearby clatter and observe investigation toward sound, not the hidden player. |
| Failure | Raise one observer to 100 or run down the timer. Confirm one result, a reason and retry. Test both on the same tick. |
| Isolation | Disconnect network, send invalid model output and retry during a pending response. No stalls, duplicate effects or stale alerts. |
| Presentation | At 1366 × 768 and 1280 × 720 the gate, choices and meters remain visible. Mute, pause and keyboard navigation work. |

**Review before expanding.** Each teammate plays one run without instructions. Record the first confusing moment, one funny moment, one unfair loss and the next strategy they want to try. Fix blocked routes, unreadable warnings and crashes before content. Change balance in one place and rerun the same seed.

## The house is the map

**ART DIRECTION    /    2.5D ISOMETRIC PIXEL ART**

Warm evening light spills across patterned tiles. A ceiling fan turns above a sofa still wrapped in plastic. The TV serial swells to a dramatic crescendo. Somewhere offscreen, a pressure cooker whistles.

### Rooms worth exploring

| Room | Details |
|---|---|
| Bedroom | Your starting point. Pick an outfit, check the group chat and search for your wallet. Good clothes attract questions. |
| Hall | Appa, the television and the most valuable object in the house, the remote. A sleeping grandfather sits behind a newspaper. |
| Kitchen | Steel vessels, a fridge covered in magnets, biscuits for the dog and the lunchbox you hoped nobody would find. |
| Guest room | Usually off limits. The Godrej cupboard holds rare equipment. Visiting cousins can turn this quiet room into a crowd. |
| Balcony | Drying clothes break sightlines. Look down to see whether your friend has arrived or the neighbour is watering her plants. |
| Entryway | A shoe rack, keys and a doorbell. Even a missing pair of slippers can give away your plans. |
| Apartment gate | The last few metres. Your friends are across the road. Aunty is already facing your building. |

### What you see and hear

Keep the deadline, suspicion meter and current objective visible. Show sound as expanding rings. Let walls fade when they block the player and give nearby objects short interaction prompts.

Start with relaxed Indian classical music and everyday household sounds. Switch to an absurdly grand orchestra when someone spots you. Cut to silence when Amma says your full name.

> The front door feels like victory. The gate is still one encounter away.

## One protagonist, many approaches

Everyone starts as the same first-year college student in pyjamas. Go straight from Play to the bedroom. There is no hero picker, loadout screen, background bonus or unlockable archetype. Clothes and items are tools anyone can find during a run. Reverse Mode is a separate future ruleset.

**Stealth.** Crouch behind the sofa while Appa watches the match. Peek around the armrest, wait for his gaze to move, then cross the hall. Cover blocks sight only when it sits between observer and player. A ringing phone can still give you away.

**Diplomacy.** Fetch the lunchbox, wash it, tell Amma where you’re going and agree on a return time. Permission clears the door check even if everyone sees you. You can still miss the outing.

**Chaos.** Pay your sister for a diversion. When Chithi arrives with a better offer, decide whether to rescue the plan or turn the errand into a legitimate reason to go outside. Switching approaches mid-run is the point.

## Household intelligence

**FIELD GUIDE    /    THE FAMILY**

### Amma   •   The All-Seeing One   /   5 out of 5

Recognises your footsteps, notices missing slippers and detects perfume from several rooms away. Can hear a cupboard opening over the mixer grinder. Mother’s Intuition occasionally raises suspicion even if you’re standing perfectly still.

> “Enna da, enga kelambitta?”

### Appa   •   The Grand Inquisitor   /   4 out of 5

His newspaper lowers. Where are you going? Who’s coming? What does their father do? What happened to last week’s money? “How are placements going?” You are in first year. Financial Audit opens a timed challenge about your spending. A close cricket match holds his attention.

### Chithi   •   The Intelligence Bureau   /   5 out of 5

Collects observations, compares explanations and calls reinforcements. She can share your last seen location. Her Family WhatsApp Group alert raises suspicion across the house. “Akka, unga paiyan enga poraan?”

### Mama   •   The Unskippable Cutscene   /   3 out of 5

Get too close and lose precious time to stories about college, investments and today’s generation. Unsolicited Career Advice briefly locks movement. Another uncle with opposing political opinions can draw him into a debate.

### Paati   •   Guardian of Nutrition   /   4 out of 5

One More Dosa restores energy and slows movement. Nobody knows which dosa is actually the last one. Earn her affection and she can become your strongest ally.

### Neighbourhood Aunty   •   The Watcher   /   6 out of 5

It’s 6:47 PM. She’s watering a single plant. Instant Transmission lets her tell Amma where you are before you finish walking past.

## The resistance

**ALLIES    /    CONTRACTS    /    BETRAYALS**

### Younger sibling   •   The Mercenary

A highly effective contractor with absolutely no commitment to exclusivity. Pay for a favour, then decide how much of your plan you’re willing to reveal.

| Fee or time | Details |
|---|---|
| ₹10 | Retrieve your wallet. |
| ₹15 | Occupy the television. |
| ₹20 | Distract Amma. |
| ₹30 | Create a diversion. |
| ₹50 | Keep a secret. |
| ₹100 | Continue keeping the same secret. |

Repeated favours get expensive. Ignore a promise and loyalty drops. A better offer from Chithi can end the contract on the spot.

### Elder sibling   •   The Retired Legend

Knows routines, points out shortcuts, lends equipment and can vouch for you. Occasionally refuses on the grounds that nobody helped them at your age.

### Best friend   •   The External Operative

| Fee or time | Details |
|---|---|
| 5:30 PM | “Bro come fast.” |
| 5:32 PM | “Where are you?” |
| 5:33 PM | “Bro?” |
| 5:34 PM | “I’m outside your house.” |
| 5:35 PM | “Should I ring the bell?” |

### Family dog   •   Chaotic Neutral

Recruit with biscuits. Allegiance transfers instantly to whoever has food. May bark at absolutely nothing.

> Loyalty lost. Reason given by contractor — Chithi offered ₹100.

## Suspicion, sound and trust

**CORE RULES    /    WHAT THE PLAYER MANAGES**

### Suspicion replaces the usual health bar

| Suspicion | Details |
|---|---|
| 0–20% | Nobody cares. Explore and gather equipment. |
| Over 20–40% | Occasional questions interrupt your route. |
| Over 40–60% | Family members investigate sounds and unusual behaviour. |
| Over 60–80% | People watch the doors and check what you’re carrying. |
| Over 80–99% | Relatives coordinate and compare what you told them. |
| 100% | FAMILY MEETING. Your escape attempt stops for a household inquiry. |

Each person also has their own suspicions. Appa might be relaxed while Chithi is already on the phone. Dressing up, applying perfume, repeatedly checking messages or suddenly volunteering to help can all draw attention.

### Credibility

Repeating an explanation makes it less convincing. Conflicting accounts become a problem when family members talk. Someone who heard you promise to finish a chore can check whether you did it.

### Sound

Walking, running, moving furniture, opening cupboards, picking up keys and receiving messages all produce different sound radii. Anyone inside a ring can investigate its source. The steel tumbler gets its own slow-motion disaster sequence.

### Trust carries into tomorrow

Helping Amma, finishing work, explaining plans and returning on time build trust. A chaotic exit may get you outside today and leave you facing tougher questions tomorrow. Keeping commitments opens faster permission routes.

> The clock rewards speed. The next outing rewards keeping your word.

## Equipment and cursed loot

**INVENTORY    /    FROM COMMON TO DIVINE**

### Useful finds

| Item | Details |
|---|---|
| Rubber slippers | Common. Reduce footstep noise. |
| Ninja chappals | Legendary. Almost silent movement. |
| Engineering textbook | Rare. Temporarily boosts academic credibility. |
| Amma’s shopping bag | Epic. Opens an errand quest. |
| ₹100 note | Rare. Improves your bargaining position with siblings. |
| Hide & Seek biscuits | Common. Recruit the dog until someone offers better food. |
| College ID card | Rare. Opens academic conversation options. |
| Empty water bottle | Common. Gives you a reason to visit the kitchen. |
| Formal shirt | Epic. Improves credibility and attracts questions. |
| Laptop bag | Legendary. Carries the errand parcel and unlocks project-work dialogue. |
| Good internal marks | Mythical. Instantly raise parental trust. |
| Internship offer letter | Divine. Temporarily lifts household restrictions. |

### Cursed items

| Item | Details |
|---|---|
| Squeaky slippers | Announce every step. |
| AXE body spray | Extends your detectable presence across the map. |
| Loose change | Makes unpredictable noise while you move. |
| Family group alert | A notification you can’t instantly dismiss. |
| Unwashed lunchbox | Triggers an encounter with Amma when discovered. |
| CAT-1 results | An environmental hazard disguised as a grade report. |

> You found Ninja Chappals. Unfortunately, your pockets contain ₹17 in coins.

## Household chaos

**INTERACTIVE OBJECTS    /    RANDOM EVENTS**

### Everyday objects with strategic value

Mixer grinder, washing machine and pressure cooker change the soundscape. The TV and remote compete for attention. The router controls entertainment, the fridge supplies bargaining chips and the family photo album can start a long conversation about the past.

The doorbell moves people between rooms. A delivery can clear the hall or fill it with relatives demanding to know what you bought.

### Events that can derail a perfect run

| Event | Details |
|---|---|
| Power cut | Visibility drops and routines change. |
| India vs Pakistan | Everyone’s attention shifts with the score. Six needed off the last ball gives you a brief opening. |
| Amazon delivery | The household investigates the parcel. |
| Unexpected guests | New relatives enter the map. |
| Wi-Fi outage | Everyone leaves their room at once. |
| Family video call | A distant relative demands to see you immediately. |
| Pressure cooker | A whistle creates a brief burst of noise. |
| Your friend honks | Suspicion rises immediately. |
| Vessel returned | A neighbour begins a 20-minute conversation. |
| Electricity bill | Appa inspects every room for waste. |
| Lizard sighting | The entire family enters emergency mode. |
| Breaking news | Appa becomes temporarily unavailable. |
| Lunchbox discovered | An emergency encounter with Amma begins. |
| Cousin gets hired | A relative’s son lands a Google internship. All your attributes temporarily drop. |

> You have 15 minutes. The neighbour has 20 minutes of news.

### Combinations worth discovering

- **The serial finale.** Return the missing remote to Appa. He faces the TV, but Paati moves to the best seat and blocks your usual path. The back of the sofa is now useful cover.
- **The steel orchestra.** A mixer can mask small footsteps. An unlucky tumbler still cuts through it. Show the altered ring before the player commits.
- **Vintage ambush.** Give Mama the family photo album and he starts reminiscing with Chithi. A cousin may then ask you to help identify every person in the photograph.
- **Wi-Fi disaster.** Interact with the router and the teenager in every room emerges at once. The TV stops too. Appa is now looking directly at you.
- **One biscuit left.** Offer it to the dog for a quiet escort or keep it as sibling currency. Someone opening a packet in the kitchen can change the dog’s allegiance.
- **Nothing to see here.** Unusual helpfulness draws attention at first. Finishing the promised job earns trust. The distinction should be visible in the feedback.

## Seven levels of freedom

**CAMPAIGN    /    FROM BEDROOM TO BOSS ARENA**

### 01   Home Alone-ish   /   Tutorial

Only Amma is home. Learn movement, interaction, inventory and suspicion. Reach the apartment entrance.

### 02   The Weekend   /   Easy

Both parents are home. Your sibling is available for hire. The TV remote has mysteriously disappeared.

### 03   The Relative Invasion   /   Medium

Chithi, Mama and the cousins arrive. Navigate overlapping conversations while avoiding an appointment as the designated babysitter.

### 04   The Results Have Been Published   /   Hard

Exam results are live. Everyone notices you from further away. Appa has lowered his newspaper. Something is terribly wrong.

### 05   The Family Function   /   Very hard

A marriage hall. Around 150 relatives. Forty know you. You recognise none of them. Dodge photo sessions, career discussions, errands and the dreaded “Do you remember me?”

> “Enna, enna nyabagam illaya? Unna chinna vayasula thookirukken!”

### 06   Diwali   /   Nightmare

Sweets, firecrackers, visitors, ceremonies and group photographs compete for your time. The route through the house keeps changing.

### 07   The Final Escape   /   Impossible

You reach the gate. Amma calls your full name. The screen fades to black. A giant bar appears above the words “AMMA • SHE WHO ALREADY KNOWS.”

Phase one tests your memory of earlier promises. Phase two asks you to handle remaining chores with limited time and resources. Phase three is a negotiation over your plans and return time.

## Modes and replayability

**SIX WAYS TO PLAY    /    THREE DIFFICULTY SETTINGS**

### Choose a mode

| Mode or setting | Details |
|---|---|
| Campaign | Play through the seven household scenarios. Unlock abilities and discover family history. |
| Quick Escape | A three-minute sprint with a fresh household arrangement and a limited starting inventory. |
| Daily Escape | Everyone gets the same rooms, relatives and equipment. Compare finish time, suspicion and creative solutions. |
| Endless Relatives | Another relative arrives every 30 seconds. See how long you can survive the introductions. |
| Reverse Mode | Play as Amma. Manage chores, visitors and dinner while working out what the teenager is planning. |
| Sibling Warfare | Two players want to leave. Only one has permission. Cooperate, trade favours or betray each other. |

### Choose the pressure

The campaign labels describe how complicated each scenario gets. A separate setting lets players adjust how forgiving a run feels.

| Mode or setting | Details |
|---|---|
| Easy | Longer warnings and more time to recover from mistakes. |
| Medium | Standard routines, sound ranges and consequences. |
| Hard | Shorter openings, sharper hearing and less room for conflicting explanations. |

### What changes between attempts

Rearrange familiar rooms, furniture, starting items, family members, schedules, weather and unexpected events. Change the reason for leaving and the location of the exit. Keep the daily scenario identical for everyone so scores remain comparable.

> Try a second run as Amma. Suddenly the person moving silently through the hall in formal clothes looks extremely suspicious.

## Endings and achievements

**RESULTS SCREEN    /    THE FAMILY RECORD**

### Ten ways a Saturday can end

| Result or badge | Details |
|---|---|
| The Ghost | Reach the gate without raising suspicion. |
| The Diplomat | Negotiate permission to leave. |
| The Capitalist | Spend your entire allowance on sibling contracts. |
| The Betrayed | Your sibling sells you out. |
| The Responsible Child | Finish your responsibilities and leave with permission. |
| The Prisoner | Get grounded. |
| The Side Quest Victim | Leave the house to buy coriander. |
| The Tragedy | Get outside just as your friends cancel. |
| The True Ending | Discover why your family was worried and agree on a plan. |
| The Legendary Ending | Your parents give you spending money for the outing. |

### Achievement cabinet

| Result or badge | Details |
|---|---|
| Mission Im-Paati-ble | Survive three consecutive feeding attempts. |
| Et Tu, Brute? | Get betrayed by a sibling. |
| Generational Trauma | Survive a comparison with Sharmaji’s son. |
| Metal Gear Tumbler | Knock over a steel tumbler. |
| Academic Weapon | Find a practical use for your engineering degree. |
| Speedrunner | Escape in under 60 seconds. |
| The Negotiator | Receive permission without spending money. |
| Financial Ruin | Spend ₹500 on sibling contracts. |
| I Know a Guy | Recruit three family members. |
| Wrong Place, Wrong Time | Meet the neighbour at the gate. |
| Task Failed Successfully | Get outside to buy milk. |
| Freedom Is a Lie | Escape successfully and have the outing cancelled. |

## Two minutes away

**SAMPLE PLAYTHROUGH    /    SATURDAY EVENING**

### 5:30 PM   •   Bedroom

Arjun texts, “Bro we’re all here. Where are you?”

You reply, “Two minutes da. Almost there.”

> MISSION STARTED    /    Reach the apartment gate before 5:45 PM.

Your inventory contains ₹70, a college ID, half a packet of biscuits and a phone with 12% battery.

### The contract

Your sister intercepts you at the bedroom door. “₹50. Otherwise I’m telling Amma.” You negotiate her down to ₹30. She agrees. You have ₹40 left and, briefly, an ally.

### The arrival

The doorbell rings. Chithi walks in carrying sweets. Appa starts discussing your academic performance. Your sister silently changes sides.

> CONTRACT TERMINATED    /    Chithi offered ₹100.

### The incident

Your heel catches a steel tumbler. Time slows. The camera follows it to the floor. The screen turns red. Every other sound disappears.

> AMMA HAS ENTERED HUNTING MODE.

### The recovery

You stop running, finish the errand Amma had asked about, explain where you’re going and agree on a return time. She lets you go. You reach the gate as the music swells.

### Mission accomplished

Your phone vibrates. One message from Arjun.

> “Bro sorry da, plan cancelled. Tomorrow?”     /     NEW GAME+ UNLOCKED

## Submission and demo

**22 December 2026, IST.** Use a public GitHub repository created after 11:45 AM. Submit a playable browser link, repository link, 60–90 second video and two sentences on Devpost by 6:00 PM. The optional Discord showcase is separate. Verify the build while signed out and describe only working features.

### Suggested 60–90 second demo

| Step or time | Details |
|---|---|
| 0–15 sec | Show the “almost there” text, pyjamas and deadline. |
| 15–40 sec | Hire the sibling, trigger the betrayal and kick the tumbler. |
| 40–65 sec | Show suspicion rising, complete a chore and negotiate permission. |
| 65–80 sec | Reach the gate. Reveal the cancellation and restart. |

### Two sentences for Devpost

Balancing my social life with family expectations and chores turns a simple outing into a negotiation. In Permission Denied, players navigate a crowded Indian household, manage suspicion and earn trust by keeping promises so the next outing gets easier.

## Names from the shortlist

**TITLE OPTIONS    /    WORKING IDENTITY**

### Permission Denied

The Great Indian Escape works as a subtitle for audiences unfamiliar with Tamil. The main title doubles as the message players hope they won’t see.

> Every household is a fortress. Every sibling has a price.

### Other names we considered

| Title | Details |
|---|---|
| Mission Im-Paati-ble | A family pun that puts Paati centre stage. |
| Operation Veliya Poganum | The original Tamil spy-mission premise. |
| Grand Theft Auto-Rickshaw | An absurd transport parody. |
| Escape From Amma | Straight to the central conflict. |
| The Great Indian Escape | A standalone title for a broader audience. |
| Amma’s Creed | A stealth-game parody. |
| House Arrest | Short and dramatic. |
| Where Are You Going? | The question that starts the game. |
| Grounded — The Indian Experience | A comedy simulation angle. |
| Project — Sneak Out | An undercover operation. |
| Enga Pora? | A two-word Tamil opening line. |

### Opening screen

Your friends are waiting outside. Your mother is in the hall. Your father is watching the news. Your relatives have arrived unannounced.

> Godspeed.

