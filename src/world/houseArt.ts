import type { Area, House } from "../shared/v2";
import { iso, pen, objectArt } from "./art";
import { floor } from "./house";
import { p } from "./grid";
const wine = "#54273b",
  wood = "#904134",
  gold = "#ffb537",
  ivory = "#fff2be",
  pink = "#d74157",
  jade = "#217274",
  ink = "#302139";
export function dog(f: number, back: boolean) {
  const { canvas, oval, r, l } = pen(48, 56, 24, 50);
  const stride = f === 1 ? 2 : f === 2 ? -2 : 0;
  oval(0, 0, 14, 3, "#30163966");
  for (const i of [-1, 1]) {
    r(i * 7 + stride * i, -8, 3, 9, wood);
    r(i * 7 + stride * i, -2, 4, 2, ivory);
  }
  l(-8, -10, -14, -15, wood);
  l(-14, -15, -13, -19, ivory);
  oval(-1, -9, 11, 6, wood);
  oval(0, -10, 10, 5, "#eb963f");
  r(5, -13, 4, 8, pink);
  oval(8, -13, 7, 6, wood);
  oval(8, -14, 6, 5, gold);
  oval(4, -16, 3, 5, wine);
  oval(11, -19, 2, 4, wine);
  if (!back) {
    oval(13, -11, 5, 3, ivory);
    r(10, -15, 2, 2, ink);
    r(15, -13, 3, 2, ink);
    r(13, -9, 2, 3, pink);
  }
  return canvas;
}
export function propArt(name: string, frame = 0) {
  const { canvas, oval, r, l, box, pot } = pen(160, 144, 80, 112);
  switch (name) {
    case "tank":
      box(-2.5, -2.5, 3, 3, 0, 5, "#aea1a1");
      for (let i = 0; i < 42; i++)
        oval(0, -21 - i, 31, 14, i % 10 < 3 ? "#254277" : "#2867ac");
      for (let i = 0; i < 4; i++) {
        r(-26 + i * 2, -58, 2, 34, "#79e2ff64");
      }
      oval(0, -63, 31, 14, "#499dd1");
      oval(0, -65, 14, 7, "#15345d");
      oval(0, -68, 13, 6, "#295688");
      r(28, -36, 6, 33, "#a9c5c0");
      r(29, -35, 2, 32, ivory);
      r(25, -38, 9, 4, "#c5d4ce");
      break;
    case "car":
      box(-3.5, -1.5, 4, 2, 3, 13, "#ffd9a1", "#d55548", "#872e40");
      box(-2.9, -1.45, 2.35, 1.9, 16, 11, ivory, "#325372", "#24334c");
      for (const x of [-42, -8]) {
        oval(x, Math.round(x / 2) + 4, 6, 7, ink);
        oval(x, Math.round(x / 2) + 4, 3, 4, "#bccbc5");
      }
      for (const x of [3, 23]) r(x, -11 - x / 2, 6, 4, ivory);
      r(-26, -34, 2, 11, wood);
      l(-12, -31, -8, -35, ivory);
      r(12, -13, 7, 3, gold);
      break;
    case "booth":
      box(-1.5, -1.5, 2, 2, 0, 18, "#df9760", jade, "#174151");
      for (const x of [-1.4, 0.35])
        for (const y of [-1.4, 0.35]) box(x, y, 0.12, 0.12, 18, 22, gold);
      box(-1.6, -1.6, 2.2, 2.2, 40, 4, "#e66340");
      for (let i = 0; i < 11; i++)
        box(-1.6 + 0.2 * i, -1.6, 0.06, 2.2, 44, 1, gold);
      pot(-10, -28);
      r(3, -31, 12, 7, ivory);
      r(4, -29, 9, 2, ink);
      break;
    case "pot":
      pot(0, 0, "#d87833");
      pot(6, -5);
      break;
    case "washer":
      box(-0.5, -0.5, 1, 1, 0, 21, ivory, "#c4ddce", "#618795");
      oval(-7, -9, 7, 8, jade);
      oval(-7, -9, 5, 6, ink);
      oval(-6, -8, 4, 3, frame ? "#40c2da" : "#809dd7");
      r(-12, -22, 4, 2, pink);
      break;
    case "shrine":
      box(-1.5, -0.5, 2, 1, 0, 9, gold);
      box(-1.5, -0.5, 2, 0.18, 9, 29, gold, pink, wine);
      for (let i = 0; i < 5; i++)
        box(
          -1.55 + 0.13 * i,
          -0.53 + 0.05 * i,
          2.1 - 0.26 * i,
          1.1 - 0.1 * i,
          38 + i * 3,
          3,
          i % 2 ? pink : gold,
        );
      for (const x of [-22, 4]) {
        r(x, -42 + x / 2, 3, 36, gold);
        oval(x, -14 + x / 2, 3, 2, wood);
        oval(x, -17 + x / 2, 1, frame ? 3 : 2, ivory);
      }
      oval(-8, -29, 9, 10, gold);
      oval(-8, -29, 7, 8, wood);
      oval(-8, -31, 4, 4, ivory);
      oval(-8, -24, 6, 3, gold);
      for (let i = 0; i < 13; i++)
        oval(
          -20 + i * 2,
          -38 + i / 2 + Math.round(Math.sin((i * Math.PI) / 12) * 11),
          1,
          2,
          i % 2 ? pink : gold,
        );
      break;
    case "hedge":
      box(-2.5, -0.5, 3, 1, 0, 8, wood, pink, wine);
      for (let i = 0; i < 46; i++) {
        const x = i - 39,
          y = Math.floor(x / 2) - 14 - ((i * 7) % 6);
        oval(x, y, 5, 5, i % 3 ? jade : "#579340");
        r(x, y - 4, 3, 2, i % 6 ? "#adc74a" : pink);
      }
      break;
    case "line":
      for (const x of [-48, 0]) r(x, -35 + x / 2, 2, 35, wine);
      l(-48, -58, 0, -34, ink);
      for (let i = 0; i < 48; i++) {
        const x = i - 48,
          y = Math.floor(x / 2) - 34 + Math.round(3 * Math.sin(i / 15));
        r(x, y, 1, 1, ink);
        if (i % 12 < 10) {
          r(
            x,
            y + 1,
            1,
            15 + frame * (i % 3),
            [pink, jade, gold, "#8c4276"][Math.floor(i / 12)],
          );
          r(x, y + 12, 1, 2, ivory);
          if (i % 12 === 2) r(x, y - 2, 2, 5, wood);
        }
      }
      break;
    case "key":
      oval(-4, -5, 5, 5, wood);
      oval(-4, -6, 4, 4, gold);
      oval(-4, -6, 2, 2, wine);
      r(0, -6, 10, 3, gold);
      r(7, -4, 2, 4, gold);
      break;
    case "invitation":
    case "id":
    case "marksheet":
      r(-7, -8, 14, 10, ink);
      r(-6, -7, 12, 8, name === "invitation" ? gold : ivory);
      r(-5, -6, 10, 2, name === "id" ? "#247997" : "#bf4050");
      r(-4, -3, 6, 1, ink);
      break;
    case "gift":
      box(-0.32, -0.32, 0.64, 0.64, 0, 10, "#ef5063");
      r(-1, -13, 3, 16, gold);
      r(-5, -15, 10, 3, gold);
      break;
    case "biscuits":
      r(-6, -6, 13, 8, "#c23a35");
      r(-5, -5, 11, 2, ivory);
      r(-3, -2, 7, 3, gold);
      break;
    case "shoes":
      for (const x of [-6, 1]) {
        r(x, -7, 6, 9, ink);
        r(x, -1, 6, 2, ivory);
        r(x + 1, -5, 4, 1, gold);
      }
      break;
    case "keys":
      oval(-3, -6, 5, 5, gold);
      oval(-3, -6, 3, 3, ink);
      r(0, -5, 9, 2, gold);
      r(6, -3, 2, 3, gold);
      break;
    case "wallet":
      box(-0.3, -0.2, 0.6, 0.4, 0, 4, "#a95434");
      r(-4, -6, 8, 2, ivory);
      r(3, -3, 2, 2, gold);
      break;
    case "phone":
      r(-5, -7, 11, 8, ink);
      r(-4, -6, 8, 6, "#71f5de");
      break;
    default:
      return objectArt(name, frame);
  }
  return canvas;
}
export function surface(area: Area, house: House, night: boolean) {
  const { canvas, ctx, box, oval, l, r } = pen(1152, 704, 480, 120);
  const { rooms, props, wall, grid } = floor(area);
  const open = area === "compound" || area === "terrace";
  const palette = [
    ["#edaa75", "#e69d6a"],
    ["#b96153", "#c86e53"],
    ["#da9163", "#df986a"],
    ["#ebba84", "#edb47e"],
    ["#cc8060", "#d98867"],
    ["#9fbba6", "#aecbb4"],
    ["#d7785d", "#df8967"],
    ["#9fb071", "#adbb73"],
  ];
  for (const [i, [name, x, y, X, Y]] of rooms.entries()) {
    const garden = name === "Garden" || name === "Backyard";
    const colors = palette[garden ? 7 : open ? (i % 2 ? 4 : 5) : i % 7];
    for (let a = x; a <= X; a++)
      for (let b = y; b <= Y; b++) {
        const q = iso(p(a, b));
        box(a - 0.5, b - 0.5, 1, 1, -9, 9, colors[(a + b) % 2], wood, wine);
        l(q.x - 15, q.y, q.x, q.y - 7, "#ffe9c678");
        l(q.x, q.y - 7, q.x + 15, q.y, "#ffedca66");
        oval(q.x, q.y - 8, 2, 1, garden ? jade : "#873b4266");
        for (let j = 0; j < 5; j++)
          r(
            q.x + ((a * 7 + b * 11 + 13 * j) % 17) - 8,
            q.y + ((a + b + j * 3) % 7) - 3,
            2,
            1,
            garden ? "#6e9147" : "#75283819",
          );
        if ((a === x || b === y) && !open)
          box(a - 0.5, b - 0.5, 1, 1, 0, 0, "#6b193632");
      }
    if (!open && !garden && i !== 5) {
      const u = x + Math.floor((X - x) / 2) - 1,
        v = y + Math.floor((Y - y) / 2) - 1,
        c = [jade, wine, pink][i % 3];
      [wine, c, gold, c, ivory, c].forEach((col, j) =>
        box(
          u - 0.5 + j * 0.08,
          v - 0.5 + j * 0.08,
          3 - j * 0.16,
          3 - j * 0.16,
          0,
          0,
          col,
        ),
      );
      for (let j = 0; j < 9; j++) {
        const q = iso(p(u + (j % 3), v + Math.floor(j / 3)));
        oval(q.x, q.y, 4, 2, gold);
        oval(q.x, q.y, 2, 1, c);
      }
    }
  }
  for (const [, x, y, X, Y] of rooms)
    for (let a = x; a <= X; a++)
      for (let b = y; b <= Y; b++) {
        for (const [i, j] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]) {
          const other = p(a + i, b + j),
            outside = !grid.roomAt(other);
          if (
            !outside &&
            (i + j < 0 || grid.roomAt(other) === grid.roomAt(p(a, b)))
          )
            continue;
          const closed = wall(p(a, b), other),
            high = outside && i + j < 0 && !open;
          const u = a - 0.5 + Math.max(0, i) * 0.9,
            v = b - 0.5 + Math.max(0, j) * 0.9,
            w = i ? 0.1 : 1,
            d = j ? 0.1 : 1;
          const height = high ? 49 : closed ? 7 : 1;
          box(
            u,
            v,
            w,
            d,
            0,
            height,
            closed ? "#ffcd89" : gold,
            high ? "#f59661" : wood,
            high ? "#cd6a53" : wine,
          );
          if (high) {
            box(u, v, w, d, 0, 6, gold);
            box(u, v, w, d, 46, 3, wine);
            const q = iso(p(a + i * 0.5, b + j * 0.5));
            for (let k = -8; k < 8; k++) {
              const z = q.y + Math.floor((k * (i ? -1 : 1)) / 2);
              r(q.x + k, z - 11, 1, 2, gold);
              if ((a + b) % 5 === 2) {
                r(q.x + k, z - 39, 1, 26, wine);
                if (Math.abs(k) < 7 && k % 5) {
                  r(q.x + k, z - 37, 1, 22, gold);
                  r(q.x + k, z - 29, 1, 9, ivory);
                }
              }
              if ((a + b) % 5 === 4 && Math.abs(k) < 6) {
                r(q.x + k, z - 36, 1, 15, wine);
                if (Math.abs(k) < 5) r(q.x + k, z - 35, 1, 12, jade);
              }
            }
            if ((a + b) % 5 === 4) {
              oval(q.x, q.y - 29, 3, 4, gold);
              oval(q.x, q.y - 24, 4, 2, pink);
            }
          }
          if (!closed)
            for (const t of [0, 0.88])
              box(u + j * t, v + i * t, 0.14, 0.14, 0, 12, gold, pink, wine);
        }
      }
  // Draped mandap with jasmine strings, marigold swags and a silk runner.
  if (area === "venue") {
    box(10.5, -0.45, 6, 5.85, 0, 0, wine);
    box(10.62, -0.34, 5.76, 5.62, 0, 0, gold);
    box(10.69, -0.26, 5.62, 5.46, 0, 0, pink);
    box(13, 5.18, 1.3, 8.25, 0, 0, wine);
    box(13.06, 5.2, 1.18, 8.2, 0, 0, "#c32e54");
    for (let k = 0; k < 16; k++) {
      const a = iso(p(13.6, 5.5 + k / 2));
      oval(a.x, a.y, 3, 1, gold);
    }
    for (let k = 0; k <= 144; k++) {
      const x = k + 136,
        y = Math.floor(x / 2) - 6;
      r(
        x,
        y - 58,
        1,
        54,
        [wine, "#b52b51", pink, "#f36565"][Math.floor(k / 3) % 4],
      );
      r(x, y - 60, 1, 4, gold);
      const fall = Math.round(14 * Math.abs(Math.sin((Math.PI * k) / 48)));
      if (k % 4 === 0)
        for (let j = 0; j < 8; j++) r(x, y - 52 + fall + j * 2, 1, 1, ivory);
      oval(x, y - 54 + fall, 2, 2, k % 6 < 3 ? gold : "#f57724");
      if (k % 12 === 0) oval(x, y - 37 + fall, 2, 3, gold);
      if (k % 48 === 0) {
        r(x - 2, y - 64, 5, 65, wood);
        r(x - 1, y - 65, 2, 65, gold);
        oval(x, y - 66, 4, 3, ivory);
      }
    }
  }
  for (const { x, y, w, h } of props)
    box(x - w + 0.35, y - h + 0.46, w + 0.28, h + 0.25, 0, 0, "#52163352");
  for (const link of house.links.filter((l) => l.from.area === area)) {
    const { x, y } = link.from,
      q = iso(link.from);
    if (link.id.startsWith("stairs")) {
      for (let k = 0; k < 6; k++)
        box(
          x - 0.5,
          y - 0.5 + k / 6,
          1,
          0.16,
          0,
          (link.id.endsWith("up") ? 6 - k : k + 1) * 2,
          ivory,
          wood,
          wine,
        );
      if (link.requires) {
        r(q.x - 4, q.y - 22, 8, 10, ink);
        r(q.x - 2, q.y - 20, 4, 6, gold);
        r(q.x - 6, q.y - 16, 12, 8, gold);
        r(q.x - 1, q.y - 14, 3, 4, ink);
      }
    } else if (link.id.startsWith("garage")) {
      for (let k = 0; k < 7; k++)
        box(x - 0.5, y - 0.5 + k / 7, 1, 0.14, 0, 2, k % 2 ? ink : gold);
    } else {
      for (let k = 0; k < 12; k++)
        for (let j = 0; j < 32; j++) {
          const theta = (k * Math.PI) / 6 + Math.sin((j * Math.PI) / 16) * 0.2,
            t = 22 * Math.sin((j * Math.PI) / 32);
          r(
            q.x + t * Math.cos(theta),
            q.y + t * Math.sin(theta) * 0.5,
            2,
            1,
            k % 2 ? ivory : pink,
          );
        }
      oval(q.x, q.y, 6, 3, gold);
    }
  }
  if (area === "compound")
    for (let i = 2; i <= 30; i++) {
      box(i - 0.5, 17.5, 1, 3, -10, 1, "#554557");
      if (i === 6 || i === 28)
        for (let j = 0; j < 5; j++)
          box(i - 0.5, 17.6 + 0.27 * j, 1, 0.14, -9, 0, ivory);
      if (i % 2) box(i - 0.5, 18.9, 1, 0.12, -9, 0, ivory);
    }
  for (const [, x, y] of rooms) {
    const q = iso(p(x + 2, y + 2));
    const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 109);
    g.addColorStop(0, night ? "#ffb44079" : "#fff1974d");
    g.addColorStop(1, "#ff993300");
    ctx.fillStyle = g;
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillRect(q.x - 110, q.y - 110, 220, 220);
  }
  if (night) {
    ctx.fillStyle = "#15185099";
    ctx.fillRect(-480, -120, 1152, 704);
  }
  return canvas;
}
