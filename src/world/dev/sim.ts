// Stationary contract fixture only. P2 supplies observer logic and outcomes.
import type { Config, Grid, Frame, View } from "../../shared/types";
import { sampleView, balance as b } from "../../shared/config";
import { distance, nearest } from "../grid";
export function createSim(config: Config, grid: Grid) {
  const v = structuredClone(sampleView);
  v.runId = config.runId;
  v.left = b.seconds[config.difficulty];
  let fakeClatter = false,
    fakeResult = false;
  function debug(e: KeyboardEvent) {
    if (e.repeat || v.phase !== "playing") return;
    if (e.code === "F7") fakeClatter = true;
    if (e.code === "F8") fakeResult = true;
  }
  const debugging =
    import.meta.env.DEV && config.demo && typeof window !== "undefined";
  if (debugging) window.addEventListener("keydown", debug);
  let serial = 0,
    steps = 0,
    fallen = false,
    hired = false,
    visit = 0,
    mixer = 0;
  function cue(
    text: string,
    cue = "deal",
    pos?: Frame["player"],
    radius?: number,
  ) {
    v.alerts = [
      ...v.alerts.slice(-7),
      { text, cue, id: ++serial, pos, radius },
    ];
  }
  function finish(ending: string, win = false) {
    v.phase = "result";
    v.ending = ending;
    v.tip = win
      ? "Arjun  •  Sorry da, plan cancelled. Tomorrow?"
      : "Try running through the hall to the east door.";
    cue(v.tip, win ? "win" : "loss");
  }
  function step(frame: Frame): View {
    const { dt, player, gait, actions } = frame;
    if (v.phase === "result") return v;
    if (v.phase === "choice") {
      const a = actions[0];
      if (a?.type === "choice" && v.choices.some((c) => c.id === a.id)) {
        if (a.id === "hire") {
          v.cash -= b.price;
          hired = true;
          visit = config.demo ? 2 : 0;
          cue("₹30 paid • Appa distracted");
          v.actors[1].facingDeg = 270;
        }
        if (a.id === "promise") {
          v.permission = true;
          cue("Amma agreed • Be home by 7!", "permission");
        }
        v.phase = "playing";
        v.choices = [];
        v.prompt = "";
      }
      return v;
    }
    if (fakeResult) {
      finish("The Prisoner");
      return v;
    }
    if (fakeClatter) {
      fakeClatter = false;
      cue("Fixture • Tumbler", "clatter", grid.objects.tumbler, 8);
    }
    v.left = Math.max(0, v.left - dt);
    if (v.left < 1e-8) {
      v.left = 0;
      finish("Too Late");
      return v;
    }
    if (visit > 0 && (visit -= dt) <= 0) {
      cue("Contract terminated • Chithi offered ₹100!", "betrayal");
      v.actors.push({
        id: "chithi",
        pos: { x: 12, y: 6 },
        facingDeg: 270,
        state: "visiting",
        suspicion: 0,
      });
      v.actors[1].facingDeg = 0;
    }
    if (hired && v.left <= until) v.actors[1].facingDeg = 0;
    mixer = Math.max(0, mixer - dt);
    if (gait !== "idle" && (steps += b.speed[gait] * dt) >= 1) {
      steps--;
      cue(
        "",
        "step",
        player,
        b.noise[gait] *
          (v.items.includes("slippers") ? 0.5 : 1) *
          (mixer && grid.roomAt(player) === "Kitchen" ? 0.5 : 1),
      );
    }
    const cup = grid.objects.tumbler!;
    if (!fallen && distance(player, cup) <= b.clatterDistance) {
      fallen = true;
      v.suspicion = v.peak = v.actors[1].suspicion = 25;
      cue("CLANG! Appa heard the tumbler", "clatter", cup, 8);
    }
    const a = actions[0];
    if (a?.type === "interact" && nearest(player, v) === a.target) {
      switch (a.target) {
        case "slippers":
        case "lunchbox":
          v.items.push(a.target);
          cue(
            a.target === "slippers"
              ? "Slippers on • Half the noise"
              : "Lunchbox packed • Take it to the sink",
          );
          break;
        case "sink":
          if (v.items.includes("lunchbox")) {
            v.items.splice(v.items.indexOf("lunchbox"), 1, "washed");
            v.trust += b.washTrust;
            v.actors[1].suspicion = v.suspicion = Math.max(0, v.suspicion - 15);
            cue("Lunchbox washed • +20 trust");
          } else
            cue(
              v.items.includes("washed")
                ? "Already washed"
                : "Bring your lunchbox first",
            );
          break;
        case "mixer":
          mixer = b.mixer;
          cue("Mixer on • Quieter steps for 8s");
          break;
        case "sibling":
          if (hired) cue("One deal per outing!");
          else {
            until = v.left - 10;
            v.phase = "choice";
            v.prompt = "₹50, or I tell Amma.";
            v.choices = [
              { id: "hire", label: "Counter with ₹30" },
              { id: "decline", label: "Decline" },
              { id: "cancel", label: "Cancel" },
            ];
          }
          break;
        case "amma":
          if (v.trust >= 60) {
            v.phase = "choice";
            v.prompt = "Where are you going, kanna?";
            v.choices = [
              { id: "promise", label: "Cricket at the park • Back by 7" },
              { id: "cancel", label: "Cancel" },
            ];
          } else cue("Amma • Wash your lunchbox first!");
          break;
        case "gate":
          finish(
            v.permission
              ? "The Responsible Child"
              : v.peak
                ? "The Great Escape"
                : "The Ghost",
            true,
          );
          break;
        default:
          cue("How are your marks, da?");
      }
    }
    v.objective = v.permission
      ? "Permission granted • Reach the gate"
      : v.items.includes("washed")
        ? "Ask Amma or head to the gate"
        : v.items.includes("lunchbox")
          ? "Wash at the sink or sneak out"
          : "Reach the gate by 5:45 PM";
    return v;
  }
  let until = -1;
  return {
    step,
    dispose() {
      if (debugging) window.removeEventListener("keydown", debug);
    },
  };
}
