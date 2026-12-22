# P1 | House, rendering and integration

Read [the master](00-Master.md) first. Implement only P1 on codex/v2-world. You own src/world/**, src/shared/**, src/main.ts, index.html, public/world/**, tests/world/**, root build configuration, package files and README. P3 previously touched presentation here. Coordinate art with P3 but keep one writer. Do not edit src/sim or src/ui.

## Unblock the team first

1. Inspect src/world/{Apartment,grid,run}.ts and both existing entry points. Capture baseline test outcomes. Preserve legacy Weekend until the new path works.
2. Implement the master's shared contract, optional migration fields, scenario IDs, difficulty defaults, nearest-target helper and W42 snapshots in src/shared. Supply one fixture factory and a tiny two-floor test house. Include familiar old View fields in every snapshot. Check all existing consumers compile, including exhaustive records. Coordinate consumer fixes in their owners' branches if needed.
3. Provide the common revision to P2 and P3 before polishing art. Share link/site IDs and units. For initial W42 use wallet.laundry, wallet.study, key.study, phone.parents, shoes.hall, lunchbox.bedroom, sink.kitchen, mixer.kitchen, hide.wardrobe, biscuits.kitchen, gate.main and gate.side. P2 chooses active slots. Provide authored NPC start and patrol markers separately identifiable by kind. Do not hardcode seed-specific gameplay in the renderer.

## Build the space

Start with collision and simple shapes. Author the 24 named spaces and six bidirectional connections in the master. Use local tile coordinates per area. Give each floor a distinct silhouette and at least one loop where players can break pursuit. Suggested initial footprints are 32×24 first, 36×26 ground, 26×18 terrace and 32×18 compound. Adjust for actual traversal and screen readability.

- Bedroom opens to landing and study. Parents overlook the short route. Study stairs offer a longer way past the kitchen. Reserve a quiet staging tile at every landing.
- Ground hall exposes the shoe rack. Place sofa cover before the dining crossing. Connect kitchen to dining and utility, with access to backyard. Keep laundry reachable from both stairs. Make the front door a transition, never a win.
- Roof tank blocks sight. Clotheslines obscure sprites only where the player remains readable. Put the key check before entering the external route. Ensure return travel cannot trap players.
- Separate parking and garden approaches with cover. Make both street boundaries obvious. Add landmark props such as rangoli by the main door and a blue tank on the roof.

Keep walkability, sight, noise and art footprints aligned. Test diagonal corners and interaction through walls. Run reachability over walkable interaction tiles, including key-before-lock ordering. Supply all legal slot combinations to P2 for validation.

## Runtime and art

Keep one Phaser scene loop and fixed 1/60 tick. Consume fresh E edges, clear held input on blur, menu and retry, and suppress player movement in dialogue. Continue sending ticks during dialogue. When P2 changes area, swap visible layers, snap camera and fade the previous floor briefly. Never advance NPCs in the renderer. Render only local actors, current sites and applicable noise rings. Respect hidden state, reduce motion and avoid walls obscuring the player. Use original pixel assets consistent with the current build.

Use isolated dev adapters only while dependencies are missing. Replace them with real createSim and mountUI before acceptance. Preserve nextRun seed semantics. Dispose listeners, tweens, audio hooks and scene state exactly once. Later add crowd sprites, night lighting, garage and a separate venue layout with the same House interface.

## Evidence to hand off

- Unit tests for every directed link, invalid approach, locked shortcut, return spawn, overlap at identical x/y across floors and reachable gates.
- Browser journeys for all three wins, one failure of each kind, delayed pursuit after travel and returning upstairs. Test holding E at a landing and blur during transition.
- Verify one canvas and one loop after ten retries. Capture all four areas and check HUD clearance at the master's three viewport sizes.
- Run the master commands, record shared revision, remaining integration gaps and route timings. Report failures to the relevant owner with seed and actions. Do not silently patch another owner's files.
