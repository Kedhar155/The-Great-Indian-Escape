import type { Level, Site } from "../../shared/v2";

export const missions = {
  home: [
    "id.bedroom",
    "college_id",
    "Take the bedroom ID",
    "Meet Arjun at the side gate",
  ],
  weekend: [
    "wallet.laundry",
    "wallet",
    "Find the ticket",
    "Cross either gate to the street",
  ],
  invasion: [
    "phone.parents",
    "phone",
    "Get phone from parents’ room",
    "Leave before tea",
  ],
  results: [
    "marksheet.study",
    "marksheet",
    "Get marksheet from study",
    "Reach tuition pickup outside",
  ],
  function: [
    "gift.guest",
    "gift_bag",
    "Get gift bag from guest room",
    "Catch the auto outside",
  ],
  midnight: [
    "keys.hall",
    "keys",
    "Get keys in living room",
    "Slip through a gate quietly",
  ],
  wedding: [
    "invitation.stage",
    "invitation",
    "Take invitation on stage",
    "Reach car in wedding parking",
  ],
} as const satisfies Record<Level, readonly [string, string, string, string]>;

export function roster(level: Level, id: string) {
  if (level === "home") return ["amma", "sibling"].includes(id);
  if (id.startsWith("guest"))
    return level === "function" || level === "wedding";
  if (id === "neighbour")
    return ["results", "midnight", "invasion"].includes(level);
  if (id === "paati" || id === "chithi")
    return ["function", "invasion"].includes(level);
  return true;
}
export function available(level: Level, s: Site) {
  const kind = s.id.split(".")[0];
  if (s.id === missions[level][0]) return true;
  if (level === "wedding") return kind === "car";
  if (level === "home")
    return ["gate.side", "hide.wardrobe", "slippers.bedroom"].includes(s.id);
  if (kind === "decoy") return level === "results";
  if (kind === "delivery") return level === "function" || level === "weekend";
  if (kind === "phone") return level === "midnight" || level === "weekend";
  if (
    [
      "gate",
      "hide",
      "slippers",
      "biscuits",
      "key",
      "shoes",
      "clothes",
      "mixer",
      "water",
    ].includes(kind)
  )
    return true;
  return level === "weekend" && ["wallet", "lunchbox", "sink"].includes(kind);
}
