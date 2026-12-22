# V2 release checklist

## Local release candidate

- [x] Keep both merge parents and P1 history on codex/v2-integration. Preserve untracked docs/v2.
- [x] Serve dist at the origin root. Inspect the normal URL, assets and bundle for preview code.
- [x] Pass strict TypeScript, 225 tests, production build, development and production keyboard journeys, UI smoke and phone-width difficulty tests.
- [x] Play through seven Normal chapters in order. Confirm nine saved wins across three Weekend routes, then loss, retry, new seed and settings in an isolated context.
- [x] Check denied gate, locked stairs, all links, hidden state, pause, blur, countdown, capture and timeout.
- [x] Inspect title, introductions, menus, world areas, dialogue, results, 15-person crowds and six viewport sizes.
- [x] Check local WAV requests, Web Audio starts, retry listener counts and live frame intervals.

## Before publication

- [ ] Collect independent fresh and repeat player runs with [the worksheet](PLAYTEST_WORKSHEET.md). Check fast slipper routes and watchman pressure. Test harder chapter completions and additional seeds.
- [ ] Listen on speakers and headphones, review overlap and captions, and verify every cue manually. Run a longer memory profile on lower-end hardware.
- [ ] Confirm approval for publication and whether to track the four supplied design briefs. Keep test-results, dist, private saves and environment files out of Git.
- [ ] After explicit approval, push only codex/v2-integration and open a draft PR against main. Repeat the README checks from a clean checkout. Review contributor changes before any separately approved merge or deployment.
