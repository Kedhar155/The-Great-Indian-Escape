import type { Grid, Point } from "../shared/types";
import {
  linkIds,
  siteIds,
  type Area,
  type Place,
  type House,
  type Site,
} from "../shared/v2";
import { p, trace } from "./grid";

type Room = [string, number, number, number, number]; // top left and inclusive bottom right
type Prop = [string, number, number];
type Plan = { rooms: Room[]; doors: Point[]; props: Prop[]; spawn: Point };
// Door coordinates sit on an edge, halfway between two tile centres.
const plans: Record<Area, Plan> = {
  first: {
    spawn: p(3, 3),
    rooms: [
      ["Bedroom", 0, 0, 8, 7],
      ["Study", 9, 0, 18, 7],
      ["Parents’ room", 19, 0, 28, 7],
      ["Landing", 0, 8, 28, 13],
      ["Guest room", 2, 14, 11, 20],
      ["Bathroom", 12, 14, 17, 19],
      ["Sibling’s room", 18, 14, 28, 21],
    ],
    doors: [
      p(8.5, 3),
      p(4, 7.5),
      p(15, 7.5),
      p(18.5, 5),
      p(21, 7.5),
      p(25, 7.5),
      p(5, 13.5),
      p(10, 13.5),
      p(15, 13.5),
      p(20, 13.5),
      p(26, 13.5),
    ],
    props: [
      ["bed", 2, 2],
      ["desk", 6, 0],
      ["plant", 0, 5],
      ["wardrobe", 8, 6],
      ["bench", 2, 7],
      ["books", 11, 0],
      ["desk", 15, 1],
      ["bookcase", 9, 6],
      ["books", 13, 4],
      ["plant", 18, 0],
      ["chest", 17, 7],
      ["bed", 25, 3],
      ["wardrobe", 21, 0],
      ["desk", 28, 2],
      ["plant", 19, 7],
      ["bench", 24, 6],
      ["sofa", 8, 10],
      ["plant", 0, 8],
      ["books", 18, 11],
      ["chest", 24, 9],
      ["plant", 28, 12],
      ["cot", 3, 17],
      ["cot", 4, 17],
      ["chest", 9, 15],
      ["wardrobe", 11, 20],
      ["plant", 6, 20],
      ["sink", 12, 16],
      ["plant", 16, 19],
      ["pot", 17, 15],
      ["cot", 27, 18],
      ["books", 23, 14],
      ["tv", 18, 18],
      ["desk", 24, 19],
      ["rack", 21, 21],
    ],
  },
  ground: {
    spawn: p(4, 10),
    rooms: [
      ["Pooja room", 2, 0, 8, 6],
      ["Dining room", 9, 0, 18, 6],
      ["Kitchen", 19, 0, 26, 6],
      ["Utility", 27, 0, 33, 6],
      ["Living room", 0, 7, 18, 15],
      ["Grandparents’ room", 19, 7, 26, 15],
      ["Backyard", 27, 7, 33, 20],
      ["Veranda", 3, 16, 26, 20],
    ],
    doors: [
      p(5, 6.5),
      p(8.5, 4),
      p(11, 6.5),
      p(16, 6.5),
      p(18.5, 3),
      p(26.5, 4),
      p(30, 6.5),
      p(18.5, 12),
      p(23, 6.5),
      p(26.5, 10),
      p(21, 15.5),
      p(7, 15.5),
      p(14, 15.5),
      p(26.5, 18),
    ],
    props: [
      ["shrine", 5, 1],
      ["plant", 2, 2],
      ["pot", 7, 2],
      ["bench", 15, 1],
      ["table", 14, 4],
      ["counter", 18, 0],
      ["plant", 9, 6],
      ["fridge", 19, 0],
      ["counter", 22, 0],
      ["stove", 25, 0],
      ["sink", 25, 2],
      ["mixer", 21, 4],
      ["rack", 26, 6],
      ["washer", 32, 4],
      ["wardrobe", 31, 0],
      ["pot", 27, 6],
      ["bench", 33, 6],
      ["tv", 9, 7],
      ["sofa", 11, 11],
      ["sofa", 16, 9],
      ["plant", 0, 11],
      ["books", 3, 14],
      ["chest", 6, 8],
      ["rack", 13, 15],
      ["bench", 18, 14],
      ["plant", 18, 7],
      ["table", 6, 13],
      ["cot", 20, 9],
      ["bed", 26, 15],
      ["wardrobe", 23, 14],
      ["bench", 24, 10],
      ["plant", 19, 15],
      ["plant", 27, 8],
      ["line", 32, 9],
      ["plant", 33, 12],
      ["hedge", 30, 14],
      ["bench", 32, 19],
      ["pot", 27, 20],
      ["plant", 4, 16],
      ["bench", 10, 18],
      ["plant", 17, 20],
      ["plant", 24, 17],
      ["bench", 22, 20],
    ],
  },
  terrace: {
    spawn: p(3, 12),
    rooms: [
      ["Storage", 0, 9, 7, 15],
      ["Clotheslines", 0, 0, 12, 8],
      ["Water tank", 13, 1, 23, 8],
      ["Neighbour landing", 8, 9, 23, 15],
    ],
    doors: [
      p(3, 8.5),
      p(6, 8.5),
      p(7.5, 13),
      p(12.5, 3),
      p(12.5, 7),
      p(10, 8.5),
      p(17, 8.5),
      p(22, 8.5),
    ],
    props: [
      ["wardrobe", 2, 9],
      ["chest", 6, 11],
      ["rack", 0, 14],
      ["books", 6, 15],
      ["line", 6, 2],
      ["line", 10, 5],
      ["line", 4, 6],
      ["pot", 1, 1],
      ["plant", 12, 0],
      ["tank", 18, 5],
      ["tank", 22, 3],
      ["pot", 15, 7],
      ["plant", 9, 10],
      ["bench", 15, 12],
      ["hedge", 20, 10],
      ["plant", 23, 15],
      ["pot", 18, 15],
    ],
  },
  compound: {
    spawn: p(12, 10),
    rooms: [
      ["Parking", 0, 0, 14, 8],
      ["Garden", 15, 0, 30, 8],
      ["Watchman’s booth", 0, 9, 14, 12],
      ["Main gate", 2, 13, 14, 17],
      ["Side gate", 15, 9, 30, 17],
    ],
    doors: [
      p(14.5, 2),
      p(14.5, 7),
      p(4, 8.5),
      p(11, 8.5),
      p(14.5, 11),
      p(4, 12.5),
      p(10, 12.5),
      p(11, 12.5),
      p(18, 8.5),
      p(28, 8.5),
      p(14.5, 16),
    ],
    props: [
      ["car", 6, 4],
      ["car", 12, 6],
      ["plant", 0, 8],
      ["bench", 10, 0],
      ["hedge", 19, 3],
      ["hedge", 24, 6],
      ["hedge", 29, 2],
      ["plant", 16, 5],
      ["plant", 20, 0],
      ["plant", 30, 7],
      ["bench", 24, 2],
      ["pot", 27, 6],
      ["booth", 8, 10],
      ["bench", 2, 12],
      ["plant", 14, 9],
      ["gate", 6, 17],
      ["hedge", 13, 14],
      ["plant", 3, 16],
      ["car", 21, 13],
      ["hedge", 26, 11],
      ["plant", 30, 10],
      ["bench", 18, 16],
      ["gate", 28, 17],
      ["pot", 26, 17],
    ],
  },
  venue: {
    spawn: p(2, 3),
    rooms: [
      ["Bridal suite", 0, 0, 6, 6],
      ["Dressing room", 0, 7, 6, 13],
      ["Wedding stage", 7, 0, 20, 13],
      ["Catering lane", 21, 2, 27, 13],
      ["Wedding parking", 4, 14, 27, 19],
    ],
    doors: [
      p(3, 6.5),
      p(6.5, 4),
      p(6.5, 11),
      p(20.5, 5),
      p(20.5, 12),
      p(10, 13.5),
      p(17, 13.5),
      p(24, 13.5),
    ],
    props: [
      ["wardrobe", 4, 0],
      ["bench", 5, 5],
      ["plant", 0, 6],
      ["desk", 3, 9],
      ["wardrobe", 5, 13],
      ["shrine", 14, 2],
      ["plant", 10, 2],
      ["plant", 17, 2],
      ["sofa", 15, 4],
      ...[7, 10].flatMap((y) =>
        [10, 13, 17, 20].map((x) => ["bench", x, y] as Prop),
      ),
      ["counter", 25, 2],
      ["stove", 27, 6],
      ["table", 24, 9],
      ["pot", 27, 12],
      ["car", 10, 17],
      ["car", 16, 18],
      ["car", 25, 17],
      ["hedge", 20, 15],
    ],
  },
};
const sizes: Record<string, number[]> = {
  bed: [2, 3],
  cot: [1, 2],
  table: [3, 2],
  desk: [2],
  books: [2],
  bench: [2],
  wardrobe: [2],
  chest: [2],
  counter: [3],
  stove: [2],
  sofa: [3],
  tank: [3, 3],
  line: [4],
  hedge: [3],
  car: [4, 2],
  booth: [2, 2],
  shrine: [2],
};
export function floor(area: Area) {
  const plan = plans[area],
    cells = new Map<number, string>(),
    solid = new Map<number, string>();
  const key = ({ x, y }: Point) => Math.round(y) * 100 + Math.round(x);
  for (const [name, x, y, X, Y] of plan.rooms)
    for (let i = x; i <= X; i++)
      for (let j = y; j <= Y; j++) cells.set(j * 100 + i, name);
  const roomAt = (a: Point) =>
    a.x >= -0.5 && a.x < 40 && a.y >= -0.5 && a.y < 30
      ? (cells.get(key(a)) ?? "")
      : "";
  const wall = (a: Point, b: Point) =>
    roomAt(a) !== roomAt(b) &&
    !plan.doors.some((d) => d.x * 2 === a.x + b.x && d.y * 2 === a.y + b.y);
  const props = plan.props.map(([name, x, y]) => {
    const [w = 1, h = 1] = sizes[name] ?? [];
    for (let i = x - w + 1; i <= x; i++)
      for (let j = y - h + 1; j <= y; j++) {
        const k = j * 100 + i;
        if (solid.has(k) || cells.get(k) !== roomAt({ x, y }) || !cells.has(k))
          throw Error(area + name + k);
        solid.set(k, name);
      }
    return { name, x, y, w, h };
  });
  const geometry = {
    inside: (a: Point) => !!roomAt(a),
    wall,
    prop: (a: Point) => solid.get(key(a)),
  };
  const g: Grid = {
    spawn: plan.spawn,
    objects: {},
    roomAt,
    blocked: (a, b, k) => trace(a, b, k, geometry),
    stepOK: (a, b) =>
      !geometry.prop(a) && !geometry.prop(b) && !trace(a, b, "move", geometry),
  };
  return { grid: g, rooms: plan.rooms, props, wall };
}
export function createHouse(venue = false): House {
  const first = (x: number, y: number): Place => ({ x, y, area: "first" }),
    ground = (x: number, y: number): Place => ({ x, y, area: "ground" }),
    roof = (x: number, y: number): Place => ({ x, y, area: "terrace" }),
    yard = (x: number, y: number): Place => ({ x, y, area: "compound" });
  const sites: Site[] = [];
  function site(id: (typeof siteIds)[number], at: Place, label: string) {
    sites.push({ id, at, label, kind: id.split(".")[0] });
  }
  function actor(name: string, at: Place, ...route: Place[]) {
    sites.push({ id: "spawn." + name, kind: "spawn", at, label: name });
    route.forEach((at, i) =>
      sites.push({
        id: "patrol." + name + "." + i,
        kind: "patrol",
        at,
        label: name,
      }),
    );
  }
  if (venue) {
    const hall = (x: number, y: number): Place => ({ area: "venue", x, y });
    site("invitation.stage", hall(16, 3), "Invitation");
    site("car.venue", hall(25, 17), "Departing car");
    actor("amma", hall(12, 5), hall(18, 12));
    actor("watchman", hall(21, 17), hall(12, 15));
    for (let i = 0; i < 13; i++)
      actor(
        "guest" + i,
        hall(8 + ((i * 5) % 13), [5, 8, 9, 11, 6][i % 5]),
        hall(20 - i, 12),
      );
    return {
      start: hall(2, 3),
      sites,
      links: [],
      floors: { venue: floor("venue").grid },
    };
  }
  site("wallet.laundry", ground(31, 4), "Wallet · laundry");
  site("wallet.study", first(15, 1), "Wallet · desk");
  site("key.study", first(14, 3), "Spare key");
  site("phone.parents", first(23, 6), "Phone");
  site("shoes.hall", ground(13, 15), "Shoes");
  site("lunchbox.bedroom", first(5, 3), "Lunchbox");
  site("sink.kitchen", ground(25, 2), "Wash lunchbox");
  site("mixer.kitchen", ground(21, 4), "Mixer");
  site("hide.wardrobe", first(8, 6), "Wardrobe");
  site("biscuits.kitchen", ground(22, 0), "Biscuits");
  site("gate.main", yard(6, 17), "Main gate · street");
  site("gate.side", yard(28, 17), "Side gate · spare key");
  site("slippers.bedroom", first(2, 5), "Slippers");
  site("clothes.bedroom", first(1, 7), "Change clothes");
  site("decoy.study", first(11, 0), "Open textbook");
  site("id.bedroom", first(6, 0), "College ID");
  site("marksheet.study", first(17, 7), "Marksheet");
  site("gift.guest", first(9, 15), "Gift bag");
  site("keys.hall", ground(18, 14), "Keys");
  site("water.kitchen", ground(20, 0), "Fill glass");
  site("delivery.veranda", ground(9, 18), "Delivery");
  actor("amma", ground(23, 3), ground(16, 5), ground(10, 10), ground(29, 5));
  actor("appa", ground(12, 12), ground(14, 15), ground(7, 9), first(21, 6));
  actor("sibling", first(24, 16), first(20, 11), first(10, 3));
  actor("watchman", yard(9, 10), yard(6, 15), yard(12, 7));
  actor("dog", yard(25, 5), yard(26, 8), yard(27, 15));
  actor("chithi", first(7, 17), ground(15, 4));
  actor("neighbour", roof(19, 13), roof(11, 13), roof(17, 9));
  actor("paati", ground(22, 12), ground(6, 3));
  for (let i = 0; i < 8; i++)
    actor(
      "guest" + i,
      ground(
        [8, 10, 15, 16, 19, 20, 6, 23][i],
        [17, 16, 18, 18, 17, 16, 17, 18][i],
      ),
      ground(7 + i, 10),
    );
  const links: House["links"] = [];
  function pair(i: number, from: Place, to: Place, requires?: string) {
    links.push(
      { id: linkIds[i], from, to, requires },
      { id: linkIds[i + 1], from: to, to: from },
    );
  }
  pair(0, first(12, 11), ground(4, 10));
  pair(2, first(17, 2), ground(28, 2));
  pair(4, first(2, 11), roof(3, 12));
  pair(6, roof(22, 13), yard(2, 2), "key");
  pair(8, ground(13, 19), yard(12, 10));
  pair(10, ground(32, 16), yard(29, 5));
  pair(12, ground(5, 19), yard(8, 2));
  return {
    start: first(3, 3),
    sites,
    links,
    floors: Object.fromEntries(
      (["first", "ground", "terrace", "compound"] as const).map((a) => [
        a,
        floor(a).grid,
      ]),
    ),
  };
}
export function rootGrid(h: House): Grid {
  return { ...h.floors[h.start.area]!, house: h };
}
