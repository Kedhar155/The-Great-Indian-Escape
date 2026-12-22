# P1 • Playable house and integration

**Read [Permission_Denied_Master.md](Permission_Denied_Master.md) alongside this file.** Use the prototype scope, shared types and playable slice tests there. The master wins if wording conflicts. Build only your assigned prototype. Share any requested interface changes with P1 before coding them.

**Your outcome:** A player can walk from bed to gate, use objects, hide, restart and see the other teammates’ work in one running browser game. You own the repository foundation and the integration loop.

## First handoff

1. Check the public repository creation time against the event window. Work from the team’s agreed base. Set up the proposed TypeScript stack only if empty. Add dev, build, typecheck and test scripts, ignored environment files and a single lockfile. Coordinate any provider dependency with P2.
2. Copy the master contract into src/shared/types.ts, export each type and put shared IDs and balance constants in src/shared/config.ts. Agree the import paths with both teammates. Stub src/sim/index.ts and src/ui/index.ts only on the initial shared base, then transfer those paths permanently.
3. Expose one synthetic weekend config with seed 42 and one sample View. Announce the base revision and startup command. P2 and P3 can now work on separate branches. Keep any further temporary adapters in src/world/dev/.
4. Maintain a playable integration build. Merge the house first, then the simulation and UI against the contract. Never replace a teammate’s implementation with your mock.

## Build in order

| Pass | What to implement | How to know it works |
|---|---|---|
| 1 | Draw the five rooms, blocked outer edges, six openings, labels and temporary sprites. | Both hall and kitchen routes reach the gate. |
| 2 | Implement movement, normalized diagonals, collision sliding, gait, focus loss and a fixed tick accumulator. | Running cannot cross walls or cut blocked corners. |
| 3 | Export Grid functions and coordinates. Draw furniture, interaction prompts and NPCs from View. | Standing beside a wall never allows using a sink on the other side. |
| 4 | Implement E target selection, key debouncing, pause, start, retry and new seed. | A held key cannot buy a second favour. |
| 5 | Render vision direction, sound rings, cover feedback and the clatter moment. | The screen shows why an NPC turned. |
| 6 | Add pixel textures and props. Test a production build. | No missing assets, debug overlays or stale game scenes. |

## Implementation notes

- Build logical collisions before any isometric conversion. If using diamonds, project (x−y) times half tile width horizontally and (x+y) times half tile height vertically. Sort sprites by foot position. Keep a single coordinate system for P2.
- Represent walls between tiles. For line checks, walk every crossed edge, including corners. In sight mode, tall props also block. In sound mode report whether a wall intervenes. P2 applies attenuation. Doors themselves must remain open.
- Keep static props in the map and consume dynamic changes from View. Hide slippers after pickup and hide the bedroom lunchbox while carried or washed. The tumbler remains visible after the fall. P2 owns whether it can trigger again.
- Use the nearest reachable candidate within 1.5 tiles. Prefer the gate over the decorative shoe rack. Exclude decorative props and already collected items. Never allow the player to be trapped by an NPC standing in a doorway.
- Place the HUD in an independent DOM layer. P3 owns its CSS. Forward choice commands once at dt 0. On a hidden tab pause immediately, clear the accumulator and require deliberate resume.
- First art pass should include the fan, steel vessels, plastic sofa, remote, fridge magnets, family photos and sunset window light. Keep the player readable above floor patterns. A polished top-down room is sufficient for the prototype.

## Parallel test fixture

Before P2 arrives, render an idle Amma at (19,4), Appa at (10,10) facing right and a sibling at (11,4). Toggle a local fake alert at (6,9) with radius 8 and a dummy result. With P3 absent, show an unstyled timer and prompt. Delete temporary routes before release.

## Your tests and handoff

- [ ] Test all six doors in both directions, outer walls, two exit paths and accessibility of every interactive prop.
- [ ] Compare 30 and 60 FPS movement over five seconds. Verify no diagonal boost or post-pause teleport.
- [ ] Cover breaks the sight ray. A wall reports sound obstruction. Characters never walk through the sofa.
- [ ] On retry, actor count, game loops and input listeners stay constant after ten attempts.
- [ ] Run typecheck, tests and production build. Send the exact commands, map changes, branch revision and any known issue to P2 and P3.
- [ ] Give P3 an integrated release candidate. Fix integration regressions while P3 records. Keep presentation changes out of the release candidate during filming.

## After the prototype

Add the balcony, entry animations, cutaway walls, marriage hall, Diwali decorations and template-based map generation. Validate every generated map with a reachability check. Coordinate changed room sockets with P2 before merging.

## Paste into your agent

> Read Permission_Denied_Master.md and this P1 guide. Inspect the repository first. Implement the shared base and report the contract for the team, then build only the P1 prototype. Use isolated fixtures until teammates are ready. Keep one student, two viable routes and one game loop. Never edit transferred P2 or P3 paths. Test the map, inputs and reset. Report files, checks, integration instructions and blockers. Stop before stretch features or external publication.
