import { sampleView, weekend } from "./config";
import type { Grid, Point } from "./types";
import type { Area, Place, House, CampaignView, Site } from "./v2";
const at = (area: Area, x: number, y: number): Place => ({ area, x, y });
const slot = (id: string, at: Place, kind = id.split(".")[0]): Site => ({
  id,
  at,
  kind,
  label: id.replace(".", " "),
});
export function tinyHouse(): House {
  const valid = ({ x, y }: Point) => x >= 0 && y >= 0 && x <= 5 && y <= 5;
  const floor = (name: string): Grid => ({
    spawn: { x: 1, y: 1 },
    objects: {},
    stepOK: (a, b) => valid(a) && valid(b),
    blocked: (a, b) => !valid(a) || !valid(b),
    roomAt: () => name,
  });
  const from = at("first", 4, 4),
    to = at("ground", 1, 1);
  return {
    floors: { first: floor("Bedroom"), ground: floor("Living room") },
    start: at("first", 1, 1),
    links: [
      { id: "stairs.main.down", from, to },
      { id: "stairs.main.up", from: to, to:from },
    ],
    sites: [
      slot("key.study", at("first", 2, 1)),
      slot("wallet.laundry", at("ground", 3, 2)),
    ],
  };
}
// Standalone presentation snapshots. Pass the real house to use authored coordinates.
export function makeW42(h?: House) {
  const config = { ...weekend, runId: "W42" };
  const find = (id: string, p: Place) =>
    h?.sites.find((s) => s.id === id)?.at ?? p;
  const start = h?.start ?? at("first", 3, 3);
  const stairs =
    h?.links.find((l) => l.id === "stairs.main.down")?.from ??
    at("first", 12, 11);
  const gate = find("gate.side", at("compound", 28, 17));
  const sites = h
    ? h.sites.filter(
        (s) => !["spawn", "patrol"].includes(s.kind) && s.id !== "wallet.study",
      )
    : [
        slot("wallet.laundry", at("ground", 31, 4)),
        slot("key.study", at("first", 14, 3)),
        slot("phone.parents", at("first", 23, 6)),
        slot("shoes.hall", at("ground", 13, 15)),
        slot("lunchbox.bedroom", at("first", 5, 3)),
        slot("sink.kitchen", at("ground", 25, 2)),
        slot("mixer.kitchen", at("ground", 21, 4)),
        slot("hide.wardrobe", at("first", 8, 6)),
        slot("biscuits.kitchen", at("ground", 22, 0)),
        slot("gate.side", gate),
        slot("gate.main", at("compound", 6, 17)),
      ];
  const actors = [
    ["amma", at("ground", 23, 3)],
    ["appa", at("ground", 12, 12)],
    ["sibling", at("first", 24, 16)],
    ["watchman", at("compound", 9, 10)],
    ["dog", at("compound", 25, 5)],
  ] as const;
  function view(player: Place, prompt: string): CampaignView {
    return structuredClone({
      ...sampleView,
      runId: config.runId,
      left: 300,
      items: [],
      objective: "Find your wallet in the laundry",
      prompt,
      actors: actors.map(([id, p]) => {
        const pos = find("spawn." + id, p);
        return {
          id,
          area: pos.area,
          pos,
          facingDeg: 90,
          suspicion: 0,
          state: "routine",
        };
      }),
      run: {
        area: player.area,
        player,
        hidden: false,
        household: 0,
        sites,
        tasks: [
          { id: "ticket", label: "Get ticket", done: false, optional: false },
          { id: "exit", label: "Cross a gate", done: false, optional: false },
        ],
      },
    });
  }
  const entry = view(start, "Check the laundry");
  const question = view(stairs, "Where are you going?");
  question.phase = "choice";
  question.run.answerSeconds = 8;
  question.choices = [
    { id: "water", label: "Getting water" },
    { id: "cancel", label: "Stay quiet" },
  ];
  const alert61 = view(stairs, "Search underway");
  alert61.run.household = 61;
  alert61.alerts = [
    { id: 1, cue: "search", text: "Appa is searching upstairs", area: "first" },
  ];
  const approach = { ...gate, y: gate.y - 1 };
  const result = (won: boolean) => {
    const v = view(approach, "");
    v.phase = "result";
    v.left = 168;
    v.ending = won ? "The Great Escape" : "The Prisoner";
    v.tip = won ? "Enjoy the film" : "Distract the dog before crossing";
    v.run.outcome = {
      won,
      cause: won ? "Escaped" : "Seen at gate",
      observer: won ? undefined : "watchman",
      route: "side",
      elapsed: 132,
      lies: 1,
      bribes: 0,
    };
    if (won) {
      v.run.tasks.forEach((t) => (t.done = true));
      v.items = ["key", "wallet"];
    }
    return v;
  };
  return {
    config,
    entry,
    stairs: view(stairs, "E  Living room · ground"),
    question,
    alert61,
    sideFailure: view(approach, "Need spare key and ticket"),
    caught: result(false),
    win: result(true),
  };
}
