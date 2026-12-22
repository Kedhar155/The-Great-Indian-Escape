# P3 | Campaign, interface, audio and playtesting

Read [the master](00-Master.md) first. Implement only P3 on codex/v2-ui. Own src/ui/**, public/ui/**, public/audio/**, tests/ui/** and docs/demo/**. P1 owns world visuals, src/main.ts, index.html and browser harness this time. P2 owns game state. Preserve mountUI and existing disposal semantics.

## Start without waiting for the house

Sketch and test the screen flow using current sampleView and local test-only snapshots. Switch to P1's W42 fixtures when available. Inspect src/ui/index.ts, contract.ts, audio.ts and styles.ts for Weekend/Medium assumptions, hardcoded actors and duplicate metadata. Consume shared types directly. Keep selection state independent from the live run.

## Screen flow

Title → chapter selection → difficulty → message from Arjun → Enter Bedroom → play → result → retry, new run or chapter selection.

- During the slice expose Weekend directly. In the complete campaign open Home Alone-ish first, then unlock the next chapter on any win. Show locked chapters with requirements. Leave unfinished content out of the playable menu.
- Display the chapter's situation, destination, main objective and difficulty effect. Map Normal to medium and Indian Parents to parents. Send the chosen Config, never overwrite it with the Weekend default. P1 assigns the live run ID.
- Save versioned local progress, best times per chapter and difficulty, volume, mute and reduced motion. Validate stored IDs, handle malformed or unavailable storage in memory and never erase progress on loss. Count one win per run ID. No accounts or network.
- Preserve keyboard navigation and visible focus. Esc pauses, blur pauses, returning requires explicit resume. R immediately retries from results. New Run changes seed. Neither replays the introductory messages. Send menu to leave results. Ensure one command per key press with P1.

## In play

Prioritise the route, time and immediate danger. Keep the centre of the screen clear. At narrow widths collapse optional tasks and inventory text. Test the physical keyboard experience at 390×844. Keep current movement hints consistent with P1's camera.

| Region | Information |
|---|---|
| Top left | Area name, current task and optional checklist |
| Top right | Actual countdown and household state in words and colour |
| Near bottom | Contextual E prompt, destination, missing item or refusal reason |
| Lower strip | Cash, trust, permission and compact inventory with readable labels |
| Temporary overlay | Speaker, question, numbered answers and seconds remaining |

Keep individual suspicion separate from shared alert. Never expose an unseen NPC's exact location. Show floor changes briefly and label stairs before travel. When hiding, show how to leave. Use captions for gameplay sounds. Give warnings priority over jokes. Render P2's actual answer deadline and never run a competing timer. UI emits choice IDs only. Clear old prompts, queued messages and keyboard focus on a new run.

## Sound and tone

Use original or licensed local sounds. Start audio on a user gesture. Reuse the existing audio system, deduplicate by run ID and alert ID and stop old loops on reset. Prioritise bark, ring, clatter, report, search and spotted over ambient footsteps. Keep mute, volume, pause and reduced motion working. Honour P2 audibility decisions across floors.

Keep family lines short and specific. Agree on gameplay text with P2, who supplies witnessed facts. Suggested lines include “Water? Then why are you wearing shoes?” and “Dei, fix my phone before you go.” Arjun's messages should reveal a deadline or clue. Avoid covering an interaction with a notification.

## Results

Display win, caught or late. Name the observer when known, the action that exposed the player, and a concrete countermeasure. Example: “Appa saw your shoes after you said you were getting water. Visit the sink before crossing the hall.” Show elapsed time, route, lies and money spent when supplied. Only show distance if the simulation computes a meaningful route distance. Place Retry first and keep New Run and Chapters accessible. Warm restart target is under two seconds.

## Verification and handoff

- Test all W42 snapshots, long names, no choices, three choices, response expiry, silent play, reduced motion, unavailable storage, repeated results and unlocking the final chapter.
- Test chapter and difficulty propagation, ten retries without duplicate cues or handlers, pause and focus restoration. Coordinate real keyboard tests with P1.
- Run the master checks. Supply P1 a screen checklist and P2 any missing cue or state examples.
- Own the playtest worksheet in docs/demo during implementation. Log anonymous tester code, first exposure, seed, chapter, mode, route, time, cause, retries, first win and answer to “What would you change next time?” Track voluntary retries and unexplained losses. Report sample sizes and actual outcomes. Flag unclear deaths separately from balance problems. No external analytics required.
