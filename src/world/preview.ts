// Dev-only world harness. Never imported by production. No household rules.
import { makeW42 } from "../shared/fixtures";
import {
  candidates,
  nearestTarget,
  difficulties,
  type Config,
} from "../shared/v2";
import type { Grid, Frame } from "../shared/types";
export function preview(config: Config, root: Grid) {
  const h = root.house!,
    v = makeW42(h).entry;
  v.runId = config.runId;
  v.left = difficulties[config.difficulty].seconds;
  v.objective = "World preview · " + config.level;
  v.run.sites = v.run.sites.filter((s) =>
    [
      "key.study",
      "wallet.laundry",
      "lunchbox.bedroom",
      "hide.wardrobe",
      "gate.main",
      "gate.side",
      "mixer.kitchen",
      "shoes.hall",
      "phone.parents",
      "sink.kitchen",
      "biscuits.kitchen",
      "slippers.bedroom",
      "invitation.stage",
      "car.venue",
    ].includes(s.id),
  );
  if (config.level === "wedding" || config.level === "function")
    v.actors = h.sites
      .filter((s) => s.kind === "spawn")
      .map((s) => ({
        id: s.label,
        pos: s.at,
        area: s.at.area,
        suspicion: 0,
        state: "routine",
        facingDeg: 135,
      }));
  let message = 0,
    disposed = false,
    ticks = 0;
  return {
    step(f: Frame) {
      if (disposed || f.area !== v.run.area || v.phase === "result") return v;
      const r = v.run,
        a = f.actions[0];
      if (f.dt) ticks++;
      v.left -= f.dt;
      if (v.phase === "choice") {
        r.answerSeconds! -= f.dt;
        if (a?.type === "choice" || r.answerSeconds! <= 0) {
          v.phase = "playing";
          v.choices = [];
          delete r.answerSeconds;
          message = 0;
        }
      } else {
        if (!r.hidden && h.floors[r.area]!.stepOK(r.player, f.player))
          r.player = { ...f.player, area: r.area };
        const t = nearestTarget(h, r.player, candidates(h, v));
        if (t && a && "id" in a && a.id === t.id) {
          const link = h.links.find((l) => l.id === t.id);
          if (link && a.type === "travel") {
            if (link.requires && !v.items.includes(link.requires)) {
              message = 2;
              v.prompt = "Locked · find the spare key in Study";
            } else {
              r.area = link.to.area;
              r.player = { ...link.to };
              message = 0;
            }
          } else if (t.kind === "hide") r.hidden = !r.hidden;
          else if (t.kind === "actor") {
            v.phase = "choice";
            v.choices = [{ id: "continue", label: "Continue" }];
            r.answerSeconds = 8;
            v.prompt = "Preview question";
            message = 9;
          } else if (["gate", "car"].includes(t.kind)) {
            v.phase = "result";
            v.ending = "The Great Escape";
            r.outcome = {
              won: true,
              cause: "Preview boundary",
              route: t.id,
              elapsed: ticks / 60,
              lies: 0,
              bribes: 0,
            };
          } else {
            v.items.push(t.kind);
            r.sites = r.sites.filter((s) => s.id !== t.id);
          }
        }
      }
      message -= f.dt;
      if (message <= 0) v.prompt = "";
      Object.assign(window, { worldPreview: { v, ticks, seed: config.seed } });
      return v;
    },
    dispose() {
      disposed = true;
    },
  };
}
