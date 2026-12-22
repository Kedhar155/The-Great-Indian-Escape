# Permission Denied 2.0 — P3 Screen & Cue Checklist (For P1 & P2)

## Screen Checklist for P1 (`codex/v2-world`)
1. **Title (`view === null`, `menuScreen === "title"`)**: Play, Controls, Settings, Mute toggle, Arjun teaser, isometric movement hint (`W ↗ A ↖ S ↙ D ↘`).
2. **Chapter & Difficulty Selection (`view === null`, `menuScreen === "campaign"`)**:
   - Exposes `weekend` directly during slice; shows locked chapters with requirements.
   - Difficulty options: `Easy` (`easy`), `Normal` (`medium`), `Hard` (`hard`), `Indian Parents` (`parents`).
   - Sends selected `Config` via `send({ type: "start", config })` without overwriting with Weekend default.
3. **Arjun Opening Message (`menuScreen === "opening"`)**: Chapter-specific clue/deadline + `Enter Bedroom ↵`. Never replayed on `retry` or `new`.
4. **In-Play v2 HUD**:
   - Top-left: Area chip (`FIRST FLOOR` / `GROUND FLOOR` / `TERRACE` / `COMPOUND` / `WEDDING VENUE`), current task, optional checklist (hidden at `<= 540px`).
   - Top-right: Real countdown + 5:30–5:45 PM clock + **Household Alert** (`ROUTINE` / `INVESTIGATE` / `QUESTION` / `SEARCH` / `GUARD EXITS` / `BUSTED`, separate from individual suspicion).
   - Near bottom: Hiding cover banner (`view.run.hidden`) + contextual `E` prompt.
   - Lower strip: Individual suspicion, trust, cash + delta flash, permission badge, compact inventory (icon-only at `<= 540px`).
   - Temporary dialogue overlay: Speaker portrait, question, up to 3 numbered choices (`1–3` keys), live `view.run.answerSeconds` countdown chip (no competing UI timer).
5. **Results**: Win / Caught / Late, observer + cause + countermeasure, elapsed/left/peak, optional `route`/`lies`/`bribes`/`distance` (distance shown only when provided), **Retry** (`R`) first → **New Run** → **Chapters** (emits `{ type: "menu" }`).
6. **Command Request for P1**: Handle `{ type: "menu" }` in `Apartment.ts` by disposing active sim and rendering `ui.render(null, false)` so **Chapters** returns cleanly from Pause/Results.

## Cue & State Checklist for P2 (`codex/v2-sim`)
- **Supported v2 cues (all with local WAV + procedural fallback + accessible captions)**:
  - High priority (suppress footsteps `480ms`): `bark`, `ring`, `clatter`, `report`, `search`, `spotted`, `betrayal`, `win`, `loss`.
  - Normal/low priority: `travel`, `permission`, `deal`, `step`.
- **Requested v2 `View.run` fields consumed directly**:
  - `area`, `player`, `household` (0–100 shared alert), `tasks` (`{ id, label, done, optional }[]`), `hidden`, `answerSeconds`, `outcome` (`{ won, cause, observer?, route?, elapsed, lies, bribes, distance? }`).
- **Actor/Item fallbacks**: Any new actor ID or item ID degrades cleanly without crashing.
