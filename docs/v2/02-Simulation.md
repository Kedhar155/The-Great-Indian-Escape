# P2 | Household AI, escape rules and campaign logic

Read [the master](00-Master.md) first. Implement only P2 on codex/v2-sim. Own src/sim/** and tests/sim/**. Keep createSim compatible. Request shared changes from P1. No Phaser, DOM, sound playback, storage or direct keyboard reads.

## Work that can start immediately

Use small in-memory Grid fixtures with two connected areas. Write tests for remembered excuses, report delays, demand for a ticket and a locked gate before real floor data arrives. Inspect state, rules, director, family, intelligence, navigation, perception, physical and contract modules. Preserve useful existing mechanics including sibling contract identity. Consume P1's shared definitions as soon as available.

## Deterministic tick

1. Read movement on the current floor. Reject illegal steps, stale area inputs and movement while hidden or answering. Validate a single interaction or choice. Travel requires proximity to the directed source and the required item. Commit the destination once.
2. Advance game time, scheduled events and patrols on every floor. Use a seeded generator with separate streams for placement, routines and events. No wall-clock or unseeded randomness. Keep the seed-42 fixture reproducible through test data or deterministic selection.
3. Update perception, memories and reports. Resolve capture, timeout, then valid exit. Emit one immutable result and stop. Return View.run including accepted position, active sites and tasks. Keep alert IDs monotonic per run.
4. Build candidate placements from P1 markers. Validate required items before locks, a reachable alternative and a safe opening. Bound rerolls and fall back to a known solvable arrangement. A new run should visibly change a clue, patrol or event.

## Household behaviour

Use routine → notice → investigate → question → search → resume. Each NPC knows only their own observations and delivered reports. Store witness, fact, time, place, expiry and whether it was shared. Reports name the last known location. Defer pursuit by actual walking and stair travel. No cross-floor line of sight. Allow muffled noise only near a linked opening. Preserve patrol progress offscreen.

| Character | Trigger and response | Player counter |
|---|---|---|
| Amma | Checks chores and notices shoes after a promise | Finish errand and ask permission |
| Appa | Remembers water excuse for 45 seconds and checks on contradictory sightings | Visit sink before crossing hall |
| Sibling | ₹30 buys a short distraction, a warned counteroffer can interrupt it | Pay or choose another route |
| Watchman | Questions visible unapproved departures or missing shoes | Permission, timing or alternate gate |
| Dog | Barks on close approach and draws a witness | Biscuits or wait for patrol |
| Chithi | Reports observed inconsistencies after a short call | Break contact before identification |
| Paati | Requests help near a shortcut | Help for trust or take a detour |
| Neighbour | Watches terrace crossing, calls downstairs | Wait behind tank until she turns |

Start tuning with a two-second report delay and eight-second question window. Show warning before escalation. An unanswered question adds suspicion and releases movement. No instant loss for silence. Apply household thresholds from master, once per incident. Avoid double counting reports. Quiet away from witnesses for four seconds begins local recovery. Memories outlast recovery. A witness who saw the player hide may search that spot. A guard must eventually move or leave another route open.

## First complete run

Implement the three Weekend routes and W42 positions from the master. Provide a wallet clue at bedroom start. Asking Arjun once grants ticket help and deducts 30 seconds once. Washing once grants 20 trust once. Track the water excuse separately from permission. Shoes, keys, biscuits and phone must affect actual checks. Keep mixer masking local for eight seconds. Emit prompts for refused actions and explain the reason. A cold gate interaction must never bypass the ticket. Give P3 short lines with cue keys, correct quantities, cause, tip and actual outcome statistics.

Add scheduled phone ring and silent mode first. Later add deliveries, power cuts, TV, noisy doors, decoy studying, visitors and remaining chapters. Keep chapter data separate from difficulty multipliers. Keep quests out of global mutable state.

## Tests and handoff

- Replay W42 twice with identical timed actions and compare state, ignoring run ID. Change seed and confirm meaningful variation. Check 100 seeds for reachable prerequisites and no self-locked keys.
- Prove permission, stealth and side exits, denied exit, contradiction with and without a report, an honest water trip, pursuit after stairs, dog diversion and failed bribe.
- Test alert boundaries 20/21, 40/41, 60/61, 80/81, 99/100, choice expiry, pause through host integration, last-tick ties, repeated E and stale events after retry.
- Run master checks. Give P1 replay steps and P3 example alerts, outcomes and timing. Report tuning assumptions separately from observed results.
