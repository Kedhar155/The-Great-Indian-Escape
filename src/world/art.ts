// Original pixel sprites. Coordinates in the pen are native pixels, solids use tile units.
import type { Point } from "../shared/types";
import { furniture, roomAt, rooms, p, wall } from "./grid";
export const iso = ({ x, y }: Point) => p(16 * (x - y), 8 * (x + y));
const ink = "#392339",
  wood = "#814035",
  gold = "#ffbc54",
  cream = "#fff1bc",
  rose = "#d14c50",
  dark = "#51283b",
  teal = "#227071",
  leaf = "#77ab54",
  steel = "#9db2bd";
type Pair = [number, number];
export function pen(w: number, h: number, ox: number, oy: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(ox, oy);
  function r(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function l(x: number, y: number, X: number, Y: number, c: string) {
    const n = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))) || 1;
    for (let i = 0; i <= n; i++)
      r(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, 1, 1, c);
  }
  function poly(c: string, ...v: Pair[]) {
    const ys = v.map((t) => t[1]);
    for (let y = Math.ceil(Math.min(...ys)); y < Math.max(...ys); y++) {
      const xs: number[] = [];
      v.forEach(([x1, y1], i) => {
        const [x2, y2] = v[(i + 1) % v.length];
        if (y1 > y !== y2 > y)
          xs.push(Math.round(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)));
      });
      r(Math.min(...xs), y, Math.max(...xs) - Math.min(...xs), 1, c);
    }
  }
  function oval(x: number, y: number, a: number, b: number, c: string) {
    for (let k = -b; k <= b; k++) {
      const s = Math.round(a * Math.sqrt(1 - (k / (b + 0.3)) ** 2));
      r(x - s, y + k, s * 2 + 1, 1, c);
    }
  }
  function box(
    x: number,
    y: number,
    w: number,
    d: number,
    z: number,
    h: number,
    top: string,
    left = wood,
    right = dark,
  ) {
    function at(i: number, j: number, k: number): Pair {
      return [16 * (i - j), 8 * (i + j) - k];
    }
    const a = at(x, y, z + h),
      b = at(x + w, y, z + h),
      c = at(x + w, y + d, z + h),
      e = at(x, y + d, z + h),
      f = at(x + w, y + d, z);
    poly(left, e, c, f, at(x, y + d, z));
    poly(right, b, c, f, at(x + w, y, z));
    poly(top, a, b, c, e);
    l(...e, ...c, "#fff1c34a");
    l(...c, ...f, "#29112960");
    l(...e, ...at(x, y + d, z), "#39233980");
    l(...b, ...at(x + w, y, z), "#39233980");
  }
  function pot(x: number, y: number, s = steel) {
    oval(x, y, 5, 2, ink);
    r(x - 5, y - 6, 11, 6, s);
    r(x - 4, y - 5, 2, 5, cream);
    r(x + 3, y - 5, 3, 5, "#50294077");
    oval(x, y - 6, 6, 2, cream);
    oval(x, y - 6, 4, 1, dark);
  }
  return { canvas, ctx, r, l, poly, oval, box, pot };
}
export function floorArt() {
  const { canvas, ctx, r, l, poly, box, oval } = pen(1400, 850, 560, 180);
  const colors = [
    ["#e49a69", "#ecab78"],
    ["#c87455", "#d5805c"],
    ["#97b5a1", "#bdd0ae"],
    ["#e6a164", "#eaaa71"],
    ["#b95845", "#ce6951"],
  ];
  for (let x = 0; x < 24; x++)
    for (let y = 0; y < 16; y++) {
      const i = rooms.indexOf(roomAt(p(x, y))),
        { x: a, y: b } = iso(p(x, y));
      box(x - 0.5, y - 0.5, 1, 1, -8, 8, colors[i][(x + y) % 2], wood, dark);
      l(a - 15, b, a, b - 7, "#ffedad77");
      l(a, b - 7, a + 15, b, "#fff8c244");
      for (let j = 0; j < 6; j++)
        r(
          a + ((x * 7 + y * 5 + j * 13) % 17) - 8,
          b + ((x + y + j * 5) % 7) - 3,
          2,
          1,
          "#70233412",
        );
      oval(a, b - 8, 2, 1, i === 2 ? teal : "#a95240");
      if (i === 1 || i === 4) {
        for (const s of [-1, 1]) {
          l(a + s * 5, b, a, b + s * 3, "#f9af6e");
          l(a + s * 5, b, a, b - s * 3, "#f9af6e");
        }
      }
      if (x === 0 || y === 0) box(x - 0.5, y - 0.5, 1, 1, 0, 0, "#41193244");
    }
  // Woven carpets with stepped borders, centre motifs and fringe
  for (const [x, y, w, h, c] of [
    [2, 2, 4, 3, teal],
    [10, 2, 3, 3, "#872f4b"],
    [6, 8, 6, 3, "#a83345"],
    [19, 11, 3, 3, "#742e40"],
  ] as const) {
    [dark, c, gold, c, cream, c].forEach((col, i) => {
      const t = i * 0.07;
      box(x - 0.5 + t, y - 0.5 + t, w - t * 2, h - t * 2, 0, 0, col);
    });
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        const a = iso(p(x + i, y + j));
        oval(a.x, a.y, 4, 2, "#ffbb6955");
        r(a.x - 1, a.y, 3, 1, cream);
      }
    for (let i = 0; i < w * 4; i++)
      for (const j of [-0.5, h - 0.5]) {
        const a = iso(p(x - 0.4 + i / 4, y + j));
        l(a.x, a.y, a.x + (j < 0 ? 3 : -3), a.y + (j < 0 ? -2 : 2), cream);
      }
  }
  // Kolam
  for (let k = 0; k < 8; k++) {
    const a = iso(p(20, 12));
    let prev = a;
    for (let j = 1; j <= 24; j++) {
      const t = (k * Math.PI) / 4 + Math.sin((j * Math.PI) / 12) * 0.31,
        d = 20 * Math.sin((j * Math.PI) / 24),
        q = p(a.x + d * Math.cos(t), a.y + (d * Math.sin(t)) / 2);
      l(prev.x, prev.y, q.x, q.y, cream);
      prev = q;
    }
  }
  for (const [_, x, y, w = 1, h = 1] of furniture) {
    box(x - w + 0.45, y - h + 0.5, w + 0.25, h + 0.3, 0, 0, "#641e3144");
  }
  // Back walls: painted plaster, timber skirting, framed portraits, barred sunset windows
  for (const side of [1, -1]) {
    const len = side === 1 ? 24 : 16;
    for (let i = 0; i < len * 16; i++) {
      const x = i * side,
        y = Math.floor(i / 2) - 8;
      const c =
        side < 0
          ? "#c87554"
          : i < 128
            ? "#ffbd76"
            : i < 256
              ? "#ea9561"
              : "#83b5a0";
      r(x, y - 51, 1, 51, c);
      r(x, y - 51, 1, 5, "#722e382e");
      r(x, y - 52, 1, 2, cream);
      r(x, y - 55, 1, 3, wood);
      r(x, y - 12, 1, 12, "#7b37413a");
      r(x, y - 11, 1, 2, gold);
      r(x, y - 6, 1, 6, wood);
      r(x, y - 2, 1, 2, dark);
      if (i % 16 === 0) r(x, y - 9, 1, 3, rose);
    }
    for (const start of side === 1 ? [42, 182, 340] : [35, 175]) {
      for (let i = 0; i < 36; i++) {
        const x = (start + i) * side,
          y = Math.floor((start + i) / 2) - 23;
        r(x, y - 32, 1, 34, dark);
        r(x, y - 31, 1, 30, wood);
        if (i > 2 && i < 33) {
          r(x, y - 29, 1, 27, "#ff8e5b");
          r(x, y - 23, 1, 21, gold);
          r(x, y - 15, 1, 13, cream);
          const h = [6, 3, 8, 5, 9, 4][Math.floor(i / 6)];
          r(x, y - h - 2, 1, h, "#ec7051");
          if (i % 8 === 0) r(x, y - 29, 1, 27, wood);
          for (const j of [7, 15, 23]) r(x, y - j, 1, 1, wood);
        }
        if (i < 7 || i > 28) {
          r(x, y - 33, 1, 36 + (i % 3), [rose, "#9f3145", "#f36753"][i % 3]);
          r(x, y - 13, 1, 2, gold);
        }
        r(x, y, 1, 2, cream);
      }
      const a = start * side,
        b = start / 2 - 7;
      for (let i = 0; i < 3; i++) {
        const x = a + i * 11 * side,
          y = b + i * 5.5;
        poly(
          "#ffec873d",
          [x, y],
          [x + 9 * side, y + 4],
          [x - 56 * side, y + 37],
          [x - 65 * side, y + 33],
        );
      }
    }
    for (const i of side === 1
      ? [14, 96, 142, 275, 302]
      : [81, 128, 147, 223]) {
      for (let j = 0; j < 15; j++) {
        const x = (i + j) * side,
          y = Math.floor((i + j) / 2) - 26;
        r(x, y - 19, 1, 21, dark);
        r(x, y - 18, 1, 18, gold);
        if (j > 1 && j < 13) r(x, y - 16, 1, 14, teal);
      }
      const x = (i + 7) * side,
        y = Math.floor((i + 7) / 2) - 35;
      oval(x, y, 4, 5, ink);
      oval(x, y + 1, 3, 3, "#db8750");
      oval(x, y + 5, 4, 2, [rose, "#384868", leaf, "#e98632"][i % 4]);
      r(x - 1, y, 1, 1, ink);
      r(x + 2, y, 1, 1, ink);
      if (i % 2) r(x - 1, y + 2, 4, 1, ink);
    }
  }
  // Door sills and low cutaway partitions
  for (let x = 0; x < 24; x++)
    for (let y = 0; y < 16; y++)
      for (const [i, j] of [
        [1, 0],
        [0, 1],
      ]) {
        if (
          !(i
            ? x === 23 || x === 15 || (x === 7 && y < 7)
            : y === 6 || y === 15)
        )
          continue;
        const closed = wall(p(x, y), p(x + i, y + j));
        box(
          x - 0.5 + i * 0.94,
          y - 0.5 + j * 0.94,
          i ? 0.12 : 1,
          j ? 0.12 : 1,
          0,
          closed ? 6 : 1,
          closed ? "#ffce87" : gold,
          wood,
          dark,
        );
        if (!closed)
          for (const end of [0, 0.9])
            box(
              x - 0.5 + i * 0.9 + j * end,
              y - 0.5 + j * 0.9 + i * end,
              0.15,
              0.15,
              0,
              11,
              gold,
              rose,
              dark,
            );
      }
  // Warm pools of light fall across the tilework.
  for (const [x, y] of [
    [50, 10],
    [190, 78],
    [355, 161],
    [-40, 20],
    [-169, 87],
  ]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 72);
    glow.addColorStop(0, "#ffed8970");
    glow.addColorStop(0.55, "#ffb04026");
    glow.addColorStop(1, "#ff9b3500");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 72, y - 72, 144, 144);
  }
  return canvas;
}
export function objectArt(name: string, frame = 0) {
  const { canvas, r, l, oval, box, pot } = pen(160, 144, 80, 112);
  const brass = "#e88b31",
    blue = "#476285",
    white = "#fffde0";
  const legs = (w: number, d: number, h: number) => {
    for (const x of [-w + 0.56, 0.32])
      for (const y of [-d + 0.56, 0.32])
        box(x, y, 0.14, 0.14, 0, h, wood, dark, ink);
  };
  const pillow = (x: number, y: number, z: number, c: string) => {
    box(x, y, 0.66, 0.45, z, 3, c, "#e9a45e", rose);
    box(x + 0.05, y + 0.05, 0.56, 0.35, z + 3, 1, c, c, c);
  };
  switch (name) {
    case "bed":
    case "cot": {
      const w = name === "bed" ? 2 : 1,
        h = w + 1,
        c = w === 2 ? "#218688" : rose;
      legs(w, h, 6);
      box(0.5 - w, 0.5 - h, w, 0.13, 0, 19, brass, wood, dark);
      box(0.5 - w, 0.5 - h, w, h, 3, 4, brass);
      box(0.5 - w, 0.5 - h, w, h, 7, 4, cream, "#ffcf86", "#dd9065");
      for (let i = 0; i < w; i++) pillow(0.67 - w + i, 0.73 - h, 11, white);
      box(0.47 - w, 1.42 - h, w + 0.06, h - 0.87, 8, 5, c, c, "#2a4859");
      for (let i = 0; i < 4; i++)
        box(
          0.47 - w,
          1.42 - h + i * 0.08,
          w + 0.06,
          0.05,
          13,
          0,
          i === 1 ? gold : cream,
        );
      for (let i = 0; i < w * 3; i++)
        for (let j = 0; j < (h - 1) * 3 - 1; j++) {
          const { x, y } = iso(p(0.66 - w + i * 0.33, 1.94 - h + j * 0.31));
          r(x - 1, y - 13, 3, 1, cream);
          r(x, y - 14, 1, 3, gold);
        }
      break;
    }
    case "sofa":
      legs(3, 1, 4);
      box(-2.5, -0.5, 3, 1, 3, 6, "#ef995b", rose, dark);
      box(-2.5, -0.5, 3, 0.25, 8, 12, "#ffae74", "#b8364d", dark);
      for (let i = -2; i <= 0; i++) {
        box(i - 0.46, -0.24, 0.92, 0.68, 9, 3, "#ff8571", "#c44850", "#89344a");
        const { x, y } = iso(p(i, -0.23));
        oval(x, y - 15, 1, 1, gold);
        l(x - 6, y - 11, x + 3, y - 7, "#fffaff9c");
        l(x - 5, y - 12, x + 4, y - 8, "#fffaff66");
        l(x + 1, y - 17, x + 1, y - 13, "#ffffff8c");
      }
      for (const i of [-2.5, 0.27])
        box(i, -0.3, 0.23, 0.84, 6, 9, "#ff9966", rose, dark);
      pillow(-2.16, -0.14, 12, gold);
      r(-8, -18, 7, 3, ink);
      r(-7, -18, 1, 1, rose);
      r(-4, -17, 2, 1, cream);
      break;
    case "gate":
      box(0.25, -0.59, 0.17, 1.25, 0, 40, brass, wood, dark);
      for (const v of [-0.72, 0.55]) {
        box(0.14, v, 0.36, 0.22, 0, 42, "#ffdb88", "#b45132", "#803433");
        for (const z of [0, 4, 35, 39])
          box(0.11, v - 0.04, 0.42, 0.3, z, 2, gold, wood, dark);
      }
      box(0.09, -0.76, 0.48, 1.64, 41, 4, gold, rose, wood);
      box(0.02, -0.8, 0.61, 1.74, 45, 2, "#ffbc54", wood, dark);
      for (let i = 0; i < 19; i++) {
        const y = 6 - Math.floor(i / 2);
        r(i - 5, y - 36, 1, 35, i % 4 === 0 ? wood : dark);
        for (const j of [4, 16, 20, 33]) r(i - 5, y - j, 1, 1, brass);
        if (i % 4 === 0) r(i - 5, y - 36, 1, 4, leaf);
      }
      for (let i = 0; i < 11; i++) {
        const y = -34 - i + Math.round(5 * Math.sin((i * Math.PI) / 10));
        oval(i * 2 - 5, y, 1, 2, i % 3 ? gold : rose);
        r(i * 2 - 5, y + 2, 1, 3, leaf);
      }
      oval(-2, -14, 2, 2, gold);
      r(-3, -15, 2, 1, white);
      box(-0.45, -0.35, 0.65, 0.9, 0, 1, teal);
      break;
    case "plant":
      oval(0, 0, 6, 2, dark);
      r(-5, -9, 11, 9, rose);
      r(-4, -8, 3, 7, brass);
      oval(0, -9, 7, 3, gold);
      oval(0, -9, 6, 2, wood);
      for (let i = 0; i < 11; i++) {
        const x = ((i * 7) % 23) - 11,
          y = -12 - i * 2;
        l(0, -8, x, y, teal);
        oval(x, y, 3, 3, i % 2 ? teal : "#417947");
        l(x - 2, y - 2, x + 2, y, i % 3 ? leaf : "#c3cb50");
      }
      break;
    case "bookcase":
    case "books":
    case "rack":
    case "wardrobe":
    case "fridge":
    case "chest":
    case "counter":
    case "bench": {
      const fridge = name === "fridge",
        shelf = name === "books" || name === "bookcase",
        rack = name === "rack",
        cup = name === "wardrobe";
      const w =
          fridge || rack || name === "bookcase"
            ? 1
            : name === "counter"
              ? 3
              : 2,
        h = fridge || cup ? 33 : shelf ? 23 : rack ? 14 : 10;
      box(
        0.5 - w,
        -0.45,
        w,
        0.9,
        0,
        h,
        fridge ? white : cup ? steel : "#d07b43",
        fridge ? "#89b3af" : cup ? blue : wood,
        fridge ? teal : cup ? "#303b55" : dark,
      );
      for (let i = 0; i < w * 16 - 3; i++) {
        const x = -16 * w + 3 + i,
          y = Math.floor(x / 2) + 6;
        if (shelf || rack) {
          for (let j = 0; j < (rack ? 2 : 3); j++) {
            r(x, y - 7 - j * 7, 1, 6, ink);
            if (rack) {
              if (i % 6 < 5) {
                r(x, y - 3 - j * 7, 1, 2, j ? gold : steel);
                r(x, y - 2 - j * 7, 1, 1, cream);
              }
            } else if (i % 4 !== 3)
              r(
                x,
                y - 6 - j * 7 + (i % 2),
                1,
                4,
                [rose, teal, gold, steel, leaf][(Math.floor(i / 4) + j) % 5],
              );
          }
        } else {
          r(
            x,
            y - h + 1,
            1,
            h - 2,
            i % 16 === 14
              ? dark
              : fridge
                ? "#e9ddac"
                : cup
                  ? "#668899"
                  : "#ac5635",
          );
          r(x, y - (fridge ? 21 : 6), 1, 1, dark);
          if (i % 16 === 10) r(x, y - h / 2, 2, 3, gold);
        }
      }
      if (fridge) {
        r(-14, -27, 4, 3, rose);
        r(-8, -25, 3, 3, leaf);
        r(-12, -19, 5, 6, white);
        r(-11, -20, 2, 2, blue);
        r(-3, -18, 2, 8, ink);
      }
      if (cup) {
        r(-27, -37, 10, 23, steel);
        l(-27, -27, -18, -36, white);
        l(-27, -23, -18, -32, cream);
        box(-1.25, -0.3, 1, 0.6, 33, 5, rose);
      }
      if (name === "counter") {
        for (const x of [-31, -19, -6, 4]) pot(x, Math.floor(x / 2) - 10);
        oval(-19, -26, 5, 2, steel);
        r(-20, -30, 3, 3, ink);
      }
      if (name === "chest" || name === "bench") {
        box(-1.3, -0.25, 0.9, 0.55, h, 2, cream, rose);
        box(-1.2, -0.25, 0.8, 0.55, h + 2, 2, gold, teal);
        pot(3, -h);
      }
      break;
    }
    case "tv":
      box(-0.5, -0.46, 1, 0.92, 0, 7, brass);
      box(-0.02, -0.56, 0.18, 1.12, 7, 17, blue, ink, ink);
      for (let i = 0; i < 16; i++) {
        const y = -14 - Math.floor(i / 2);
        r(i - 8, y, 1, 13, frame ? "#ffbf6c" : "#83ccec");
        r(i - 8, y + 8, 1, 3, teal);
        r(i - 8, y + 11, 1, 2, rose);
        if ((i + frame) % 4) r(i - 8, y + 11, 1, 1, cream);
      }
      oval(0, -13, 2, 3, wood);
      r(-3, -11, 6, 3, blue);
      r(8, -10, 1, 1, rose);
      break;
    case "table":
    case "desk": {
      const w = name === "table" ? 3 : 2,
        d = w - 1;
      legs(w, d, 10);
      box(0.5 - w, 0.5 - d, w, d, 10, 2, "#cf7442");
      if (w === 3) {
        for (let i = 0; i < 3; i++) {
          oval(i * 14 - 18, i * 7 - 24, 7, 4, steel);
          oval(i * 14 - 18, i * 7 - 24, 5, 2, cream);
          oval(i * 14 - 17, i * 7 - 24, 2, 1, brass);
        }
        pot(5, -19);
        pot(-25, -18);
      } else {
        box(-1.4, -0.28, 0.7, 0.5, 12, 2, cream, rose);
        r(-5, -25, 14, 10, ink);
        r(-4, -24, 12, 8, teal);
        r(-2, -21, 6, 1, cream);
        box(-0.29, -0.1, 0.76, 0.5, 12, 1, steel);
      }
      break;
    }
    case "stove":
    case "sink":
    case "mixer":
      box(
        name === "stove" ? -1.5 : -0.48,
        -0.48,
        name === "stove" ? 2 : 0.96,
        0.96,
        0,
        11,
        steel,
        teal,
        "#244558",
      );
      if (name === "sink") {
        oval(0, -11, 10, 5, white);
        oval(0, -11, 8, 4, blue);
        oval(1, -10, 6, 2, steel);
        r(6, -24, 2, 11, white);
        r(0, -24, 7, 2, white);
        r(0, -24, 2, 5, steel);
      } else if (name === "mixer") {
        oval(0, -13, 7, 4, rose);
        r(-5, -19, 11, 6, cream);
        r(-2, -16, 4, 2, rose);
        pot(0, -19);
        oval(0, -26, 6, 2, ink);
        r(6, -24, 2, 6, wood);
      } else {
        pot(-17, -20);
        oval(-17, -27, 6, 2, steel);
        r(-18, -32, 3, 4, ink);
        r(-29, -26, 7, 2, ink);
        oval(0, -12, 7, 4, ink);
        oval(0, -12, 4, 2, rose);
      }
      break;
    case "slippers":
      for (const x of [-5, 2]) {
        oval(x, 0, 3, 5, ink);
        oval(x, -1, 3, 4, blue);
        l(x - 3, 0, x, -3, white);
        l(x, -3, x + 3, 0, white);
      }
      break;
    case "tumbler":
      if (frame) {
        r(-5, -5, 10, 5, steel);
        r(-5, -4, 10, 2, cream);
        oval(5, -3, 2, 3, blue);
      } else pot(0, -1);
      break;
    case "lunchbox":
      oval(0, 0, 8, 4, ink);
      r(-7, -6, 15, 6, steel);
      r(-7, -3, 15, 2, cream);
      oval(0, -6, 8, 4, rose);
      oval(0, -7, 6, 2, gold);
      r(-1, -9, 4, 2, wood);
      break;
  }
  return canvas;
}
export function person(id: string, f: number, back: boolean) {
  const { canvas, r, l, oval } = pen(48, 56, 24, 50);
  const girl = [
      "amma",
      "chithi",
      "sibling",
      "paati",
      "guest1",
      "guest3",
    ].includes(id),
    sari = girl && id !== "sibling",
    dad = id === "appa",
    hero = id === "student";
  const skin = "#bf623a",
    lit = "#f29352",
    hair = id === "paati" ? "#a69ca6" : "#27192e",
    shirt =
      id === "watchman"
        ? "#6b9bbd"
        : id.startsWith("guest")
          ? [gold, leaf, rose, "#a080cf"][Number(id.slice(-1)) % 4]
          : hero
            ? "#ffac24"
            : dad
              ? "#fff3cf"
              : id === "amma"
                ? "#e73558"
                : id === "sibling"
                  ? "#32c8ae"
                  : "#994dab",
    shade = hero ? "#c75028" : dad ? "#dca972" : sari ? "#942552" : teal;
  const step = f === 1 ? 2 : f === 2 ? -2 : 0,
    y = f === 3 ? 5 : step ? 1 : 0;
  oval(0, 0, 9, 3, "#36183066");
  for (const i of [-1, 1]) {
    const x = i * 4 + step * i;
    r(x - 2, -11 + y, 5, 11 - y, hair);
    r(x - 1, -10 + y, 3, 8 - y, dad ? cream : "#476285");
    if (hero) for (let j = -9 + y; j < -2; j += 3) r(x - 1, j, 3, 1, steel);
    r(x - 2, -2, 6, 2, hair);
    r(x - 1, -2, 4, 1, skin);
  }
  if (sari || dad) {
    r(-7, -12 + y, 14, 11 - y, hair);
    r(-6, -11 + y, 12, 9 - y, sari ? shade : cream);
    r(-6, -4, 12, 1, gold);
    r(-3, -10 + y, 2, 6 - y, sari ? shirt : steel);
  }
  oval(0, -15 + y, 7, 7, hair);
  r(-6, -19 + y, 12, 10, shade);
  r(-3, -18 + y, 8, 8, shirt);
  for (const i of [-1, 1]) {
    const x = i * 7 - step;
    r(x - 2, -18 + y, 5, 9, hair);
    r(x - 1, -17 + y, 3, 5, shirt);
    r(x - 1, -12 + y, 3, 3, lit);
    if (girl) r(x - 1, -11 + y, 3, 1, gold);
  }
  if (sari) {
    for (let j = 0; j < 4; j++)
      l(5 - j, -18 + y, -4 - j, -9 + y, j === 0 ? gold : teal);
  } else {
    r(0, -18 + y, 1, 8, shade);
    r(1, -15 + y, 1, 1, cream);
    r(3, -16 + y, 2, 2, cream);
  }
  const t = -27 + y;
  if (girl) oval(-7, t - 4, 4, 5, hair);
  oval(0, t, 9, 9, hair);
  oval(0, t + 2, 8, 7, hair);
  oval(1, t + 2, 7, 6, skin);
  r(-3, t - 1, 11, 7, lit);
  oval(-6, t + 3, 2, 2, skin);
  oval(-2, t - 5, 7, 4, hair);
  oval(4, t - 5, 4, 3, hair);
  r(-7, t - 4, 3, 7, hair);
  if (!girl && !dad) {
    r(-6, t - 10, 5, 3, hair);
    r(-2, t - 11, 4, 4, hair);
    r(5, t - 8, 3, 4, hair);
  }
  l(-6, t - 5, -2, t - 7, "#553048");
  r(0, t - 7, 3, 1, "#553048");
  if (back) {
    oval(0, t, 8, 7, hair);
    if (girl) {
      r(-4, t + 4, 6, 11, hair);
      r(-4, t + 12, 6, 2, rose);
    }
  } else {
    for (const x of [-2, 5]) {
      r(x, t + 1, 2, f === 4 ? 1 : 3, hair);
      if (f !== 4) r(x, t + 1, 1, 1, whitePixel);
      if (dad) {
        r(x - 1, t, 5, 1, hair);
        r(x - 1, t + 4, 5, 1, hair);
        r(x - 1, t, 1, 4, hair);
      }
    }
    r(1, t + 5, 3, 1, wood);
    if (dad) {
      r(-1, t + 5, 7, 2, hair);
      r(1, t + 1, 3, 1, hair);
    }
    if (girl) {
      r(2, t - 1, 1, 2, rose);
      r(-7, t + 5, 2, 2, gold);
      if (sari) for (let j = 0; j < 4; j++) oval(-9, t + j * 2, 1, 1, cream);
    }
  }
  if (id === "watchman") {
    oval(0, t - 8, 10, 4, "#294363");
    r(-9, t - 9, 18, 3, "#608bb1");
    r(-2, t - 10, 4, 4, gold);
    if (!back) {
      r(-6, t - 6, 18, 2, ink);
      r(-1, t + 4, 7, 2, dark);
    }
  }
  return canvas;
}
const whitePixel = "#fffadb";
export function fanArt(frame: number) {
  const { canvas, poly, oval, r } = pen(80, 64, 40, 40);
  r(-1, -19, 3, 20, dark);
  for (let i = 0; i < 3; i++) {
    const t = (i * 2 * Math.PI) / 3 + (frame * Math.PI) / 12;
    const v = (x: number, y: number): Pair => [
      x * Math.cos(t) - y * Math.sin(t),
      (x * Math.sin(t) + y * Math.cos(t)) * 0.5,
    ];
    poly(wood, v(2, -2), v(27, -4), v(30, 3), v(2, 2));
    poly(brassFan, v(4, -2), v(27, -4), v(27, -2), v(4, 0));
  }
  oval(0, 0, 6, 4, dark);
  oval(0, 1, 5, 2, gold);
  return canvas;
}
const brassFan = "#db8545";
