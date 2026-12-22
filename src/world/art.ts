// Original DS Gen 5 (2.5D top-down) pixel art for Permission Denied — Tamil household.
// Pure procedural pixel canvas rendering; zero external or copyrighted assets.
import type { Point } from "../shared/types";
import { furniture, roomAt, rooms, p, wall } from "./grid";

export const TILE = 24;
export const WORLD_PAD_X = 40;
export const WORLD_PAD_Y = 72;

// 2.5D orthographic tilted top-down projection matching DS Gen 5 interiors.
// Keeps the exact same logical 24x16 grid coordinates as src/world/grid.ts.
export const iso = ({ x, y }: Point) => p(x * TILE, y * TILE);

const OUT = "#1b1418"; // Crisp dark Gen 5 pixel outline
const WALL_FACE = "#ebe3d0";
const WALL_STRIPE = "#dfd5be";
const WALL_KITCHEN = "#d7e4dc";
const WALL_KITCHEN_LINE = "#c3d4ca";
const TRIM_TOP = "#6e4e35";
const TRIM_SIDE = "#8d6543";
const BASEBOARD = "#5c3f2b";
const VOID = "#0b0a0e";
const SHADOW = "rgba(18, 12, 16, 0.28)";

const WOOD_BED_A = "#dfbc87";
const WOOD_BED_B = "#d4ad76";
const WOOD_GUEST_A = "#d5b07d";
const WOOD_GUEST_B = "#c9a16d";
const WOOD_HALL_A = "#c79a66";
const WOOD_HALL_B = "#bc8d58";
const TILE_KIT_A = "#dce7dc";
const TILE_KIT_B = "#b2cbb7";
const TILE_ENT_A = "#c9795b";
const TILE_ENT_B = "#bc6b4e";

const RUG_TEAL = "#459472";
const RUG_TEAL_HI = "#5cb08a";
const RUG_TEAL_DK = "#2e6b52";
const RUG_PLUM = "#8e3450";
const RUG_PLUM_HI = "#ad4866";
const RUG_PLUM_DK = "#5d1f33";

const CREAM = "#f6eed8";
const GOLD = "#e8a845";
const ROSE = "#cc4c4f";
const TEAL = "#348480";
const LEAF = "#4e944f";
const LEAF_HI = "#75bd63";
const STEEL = "#9db0bd";
const STEEL_HI = "#dbe6ed";
const STEEL_DK = "#5f717f";

function makeCanvas(w: number, h: number, ox = 0, oy = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(ox, oy);

  const r = (x: number, y: number, rw: number, rh: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh));
  };

  const outlineBox = (
    x: number,
    y: number,
    rw: number,
    rh: number,
    fill: string,
    border = OUT,
  ) => {
    r(x, y, rw, rh, border);
    r(x + 1, y + 1, rw - 2, rh - 2, fill);
  };

  const oval = (cx: number, cy: number, rx: number, ry: number, c: string) => {
    for (let dy = -ry; dy <= ry; dy++) {
      const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.3)) ** 2)));
      r(cx - span, cy + dy, span * 2 + 1, 1, c);
    }
  };

  const line = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      r(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, 1, 1, c);
    }
  };

  const steelPot = (cx: number, cy: number) => {
    oval(cx, cy, 4, 2, OUT);
    r(cx - 3, cy - 5, 7, 5, STEEL);
    r(cx - 2, cy - 4, 2, 4, STEEL_HI);
    r(cx + 2, cy - 4, 1, 4, STEEL_DK);
    oval(cx, cy - 5, 4, 2, STEEL_HI);
    oval(cx, cy - 5, 2, 1, STEEL_DK);
  };

  return { canvas, ctx, r, outlineBox, oval, line, steelPot };
}

function drawWovenRug(
  r: (x: number, y: number, w: number, h: number, c: string) => void,
  tx: number,
  ty: number,
  tw: number,
  th: number,
  main: string,
  hi: string,
  dk: string,
) {
  const x = Math.round(tx * TILE - TILE / 2 + 2);
  const y = Math.round(ty * TILE - TILE / 2 + 2);
  const w = tw * TILE - 4;
  const h = th * TILE - 4;

  // Rounded dark DS pixel border
  r(x + 2, y, w - 4, h, OUT);
  r(x, y + 2, w, h - 4, OUT);
  r(x + 1, y + 1, w - 2, h - 2, dk);
  r(x + 3, y + 3, w - 6, h - 6, main);

  // Subtle woven plaid grid lines (iconic Gen 5 living room texture)
  for (let gx = x + 9; gx < x + w - 5; gx += 12) {
    r(gx, y + 4, 2, h - 8, hi);
  }
  for (let gy = y + 9; gy < y + h - 5; gy += 12) {
    r(x + 4, gy, w - 8, 2, hi);
  }
  // Inner crisp trim border
  r(x + 4, y + 4, w - 8, 1, CREAM);
  r(x + 4, y + h - 5, w - 8, 1, dk);
}

function drawBarredWindow(
  r: (x: number, y: number, w: number, h: number, c: string) => void,
  x: number,
  y: number,
) {
  const w = 32,
    h = 20;
  r(x - 1, y - 1, w + 2, h + 2, OUT);
  r(x, y, w, h, TRIM_TOP);
  // Twilight blue/amber 5:30 PM sky gradient
  r(x + 3, y + 3, w - 6, 5, "#46689e");
  r(x + 3, y + 8, w - 6, 5, "#6889bd");
  r(x + 3, y + 13, w - 6, 4, "#f0b775");
  // Subtle diagonal glass gleam
  r(x + 5, y + 4, 2, 10, "rgba(255,255,255,0.28)");
  r(x + 19, y + 4, 2, 10, "rgba(255,255,255,0.22)");
  // Wooden mullions + Tamil window grill bars
  r(x + 15, y + 2, 2, h - 4, TRIM_TOP);
  r(x + 9, y + 2, 1, h - 4, "#3d2a1c");
  r(x + 22, y + 2, 1, h - 4, "#3d2a1c");
  r(x + 2, y + 10, w - 4, 1, "#3d2a1c");
  // Window sill
  r(x - 2, y + h, w + 4, 3, OUT);
  r(x - 1, y + h, w + 2, 2, TRIM_SIDE);
}

export function floorArt() {
  const mapW = 24 * TILE;
  const mapH = 16 * TILE;
  const { canvas, ctx, r, oval, line } = makeCanvas(
    mapW + WORLD_PAD_X * 2,
    mapH + WORLD_PAD_Y + 48,
    WORLD_PAD_X,
    WORLD_PAD_Y,
  );

  // Classic DS Gen 5 solid dark exterior void framing the house cutaway
  r(-WORLD_PAD_X, -WORLD_PAD_Y, canvas.width, canvas.height, VOID);

  const half = TILE / 2;

  // Outer cutaway dark bevel border around entire apartment
  r(-half - 6, -half - 44, mapW + 12, mapH + 52, "#1c171b");
  r(-half - 4, -half - 42, mapW + 8, mapH + 48, TRIM_TOP);

  // 1. Floor tiles per room
  for (let x = 0; x < 24; x++) {
    for (let y = 0; y < 16; y++) {
      const i = rooms.indexOf(roomAt(p(x, y)));
      const px = x * TILE - half;
      const py = y * TILE - half;
      const alt = (x + y) % 2 === 0;

      if (i === 0 || i === 1 || i === 3) {
        // Warm wooden plank flooring (Bedroom / Guest / Hall — DS Gen 5 interior look)
        const base =
          i === 0
            ? alt
              ? WOOD_BED_A
              : WOOD_BED_B
            : i === 1
              ? alt
                ? WOOD_GUEST_A
                : WOOD_GUEST_B
              : alt
                ? WOOD_HALL_A
                : WOOD_HALL_B;
        r(px, py, TILE, TILE, base);
        // Horizontal plank seams & subtle staggered grain
        for (let pyo = 0; pyo < TILE; pyo += 8) {
          r(px, py + pyo, TILE, 1, "rgba(76, 48, 28, 0.24)");
          r(px, py + pyo + 1, TILE, 1, "rgba(255, 240, 200, 0.14)");
        }
        const seam = (x * 7 + y * 13) % 16;
        r(px + seam, py, 1, 8, "rgba(76, 48, 28, 0.22)");
        r(px + ((seam + 11) % 22), py + 8, 1, 8, "rgba(76, 48, 28, 0.22)");
        r(px + ((seam + 5) % 22), py + 16, 1, 8, "rgba(76, 48, 28, 0.22)");
      } else if (i === 2) {
        // Kitchen soft cream & sage checkerboard ceramic tiles
        r(px, py, TILE, TILE, alt ? TILE_KIT_A : TILE_KIT_B);
        r(px, py, TILE, 1, "rgba(255,255,255,0.35)");
        r(px, py, 1, TILE, "rgba(255,255,255,0.25)");
        r(px, py + TILE - 1, TILE, 1, "rgba(50,76,62,0.18)");
        r(px + TILE - 1, py, 1, TILE, "rgba(50,76,62,0.18)");
      } else {
        // Entryway warm terracotta oxide tiles
        r(px, py, TILE, TILE, alt ? TILE_ENT_A : TILE_ENT_B);
        r(px, py, TILE, 1, "rgba(255,230,200,0.22)");
        r(px + 3, py + 3, TILE - 6, TILE - 6, "rgba(130, 56, 36, 0.10)");
        r(px, py + TILE - 1, TILE, 1, "rgba(62,24,18,0.26)");
        r(px + TILE - 1, py, 1, TILE, "rgba(62,24,18,0.26)");
      }
    }
  }

  // 2. Iconic DS Gen 5 woven bordered rugs
  drawWovenRug(r, 2, 3, 4, 3, RUG_TEAL, RUG_TEAL_HI, RUG_TEAL_DK); // Bedroom rug
  drawWovenRug(r, 10, 2, 3, 3, RUG_PLUM, RUG_PLUM_HI, RUG_PLUM_DK); // Guest room rug
  drawWovenRug(r, 6, 9, 6, 3, RUG_TEAL, RUG_TEAL_HI, RUG_TEAL_DK); // Hall centrepiece rug
  drawWovenRug(r, 18, 9, 2, 2, RUG_PLUM, RUG_PLUM_HI, RUG_PLUM_DK); // Entry accent rug (clear of kolam)

  // Traditional white rice-flour Kolam in the entryway near the gate
  const kx = 20 * TILE;
  const ky = 13 * TILE;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x1 = kx + Math.cos(a) * 14;
    const y1 = ky + Math.sin(a) * 14;
    line(kx, ky, x1, y1, "rgba(246, 238, 216, 0.65)");
    oval(x1, y1, 2, 2, "rgba(246, 238, 216, 0.72)");
  }
  oval(kx, ky, 4, 4, "rgba(246, 238, 216, 0.8)");
  oval(kx, ky, 2, 2, ROSE);

  // 3. Soft vertical north back wall (y = -0.5, height 38px)
  const wallH = 38;
  const wallTop = -half - wallH;
  for (let px = -half; px < mapW - half; px++) {
    const tileX = Math.floor((px + half) / TILE);
    const isKitchen = tileX >= 16;
    const isStripe = Math.floor(px / 8) % 2 === 0;
    const wallCol = isKitchen
      ? isStripe
        ? WALL_KITCHEN
        : WALL_KITCHEN_LINE
      : isStripe
        ? WALL_FACE
        : WALL_STRIPE;
    r(px, wallTop, 1, wallH, wallCol);
  }
  // Wall top cap & wood trim + baseboard
  r(-half - 2, wallTop - 3, mapW + 4, 3, TRIM_TOP);
  r(-half, wallTop, mapW, 2, "#cfc4ad");
  r(-half, -half - 6, mapW, 6, BASEBOARD);
  r(-half, -half - 7, mapW, 1, TRIM_SIDE);
  // Subtle contact shadow cast onto top floor row by north wall
  r(-half, -half, mapW, 5, "rgba(20, 12, 16, 0.16)");

  // Vertical wooden wall pilasters separating Bedroom / Guest / Kitchen along north wall
  for (const bx of [8, 16]) {
    const px = bx * TILE - half - 3;
    r(px, wallTop - 2, 6, wallH + 4, OUT);
    r(px + 1, wallTop - 1, 4, wallH + 2, TRIM_SIDE);
  }

  // Barred dusk windows casting gentle 5:30 PM blue-gold light
  drawBarredWindow(r, 3 * TILE - 16, wallTop + 9);
  drawBarredWindow(r, 12 * TILE - 16, wallTop + 9);
  drawBarredWindow(r, 20 * TILE - 16, wallTop + 9);

  // Small framed portrait accents on north wall (placed in clear gaps between furniture)
  for (const fx of [4 * TILE + 8, 13 * TILE + 6, 17 * TILE + 8]) {
    r(fx, wallTop + 6, 14, 15, OUT);
    r(fx + 1, wallTop + 7, 12, 13, GOLD);
    r(fx + 2, wallTop + 8, 10, 11, "#2f4e52");
    oval(fx + 7, wallTop + 12, 2, 2, "#db8b58");
    r(fx + 4, wallTop + 15, 6, 3, ROSE);
  }

  // 4. Clean internal room divider walls (respecting exact openings from grid.ts!)
  // Horizontal wall at y = 6/7 boundary (leaving openings at x = 4, 12, 20)
  for (let x = 0; x < 24; x++) {
    if (!wall(p(x, 6), p(x, 7))) {
      // Wooden doorway threshold mat/strip
      const px = x * TILE - half;
      const py = 7 * TILE - half - 2;
      r(px, py, TILE, 5, "#6b472d");
      r(px + 2, py + 1, TILE - 4, 2, "#a97d52");
      continue;
    }
    const px = x * TILE - half;
    const py = 7 * TILE - half - 8;
    // Top cap
    r(px, py - 4, TILE, 4, OUT);
    r(px, py - 3, TILE, 3, WALL_FACE);
    // Vertical inner face facing south
    r(px, py, TILE, 8, OUT);
    r(px, py + 1, TILE, 6, "#bfb399");
    r(px, py + 6, TILE, 2, BASEBOARD);
    // Subtle drop shadow south of divider
    r(px, py + 8, TILE, 4, "rgba(20, 12, 16, 0.18)");
  }

  // Vertical dividers at x = 7/8 (y<7, open y=3), x = 15/16 (open y=4 or y=13)
  for (let y = 0; y < 16; y++) {
    for (const bx of [8, 16]) {
      if (bx === 8 && y >= 7) continue;
      const closed = wall(p(bx - 1, y), p(bx, y));
      const px = bx * TILE - half - 3;
      const py = y * TILE - half;
      if (!closed) {
        r(px, py, 6, TILE, "#6b472d");
        r(px + 2, py + 2, 2, TILE - 4, "#a97d52");
        continue;
      }
      r(px, py, 6, TILE, OUT);
      r(px + 1, py, 4, TILE, "#ded5bf");
      r(px + 4, py, 1, TILE, "#b0a38b");
    }
  }

  // Left, right & bottom crisp cutaway frame rims
  r(-half - 4, -half - 4, 4, mapH + 8, OUT);
  r(-half - 3, -half - 3, 2, mapH + 6, TRIM_SIDE);
  r(mapW - half, -half - 4, 4, mapH + 8, OUT);
  r(mapW - half + 1, -half - 3, 2, mapH + 6, TRIM_SIDE);
  r(-half - 4, mapH - half, mapW + 8, 5, OUT);
  r(-half - 3, mapH - half + 1, mapW + 6, 3, TRIM_TOP);

  // Soft floor contact shadows beneath furniture footprints
  for (const [, fx, fy, fw = 1, fh = 1] of furniture) {
    const sx = (fx - fw + 0.5) * TILE + 2;
    const sy = (fy - fh + 0.5) * TILE + 3;
    r(sx, sy, fw * TILE - 1, fh * TILE - 1, SHADOW);
  }

  // Warm 5:30 PM sunlight shafts from north barred windows
  for (const wx of [3 * TILE, 12 * TILE, 20 * TILE]) {
    const grad = ctx.createRadialGradient(wx, TILE * 0.6, 6, wx, TILE * 1.4, 72);
    grad.addColorStop(0, "rgba(255, 224, 150, 0.30)");
    grad.addColorStop(0.55, "rgba(244, 185, 102, 0.10)");
    grad.addColorStop(1, "rgba(244, 185, 102, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(wx - 72, -TILE, 144, 160);
  }

  return canvas;
}

export function objectArt(name: string, frame = 0) {
  // Large enough for 3x2 furniture anchored at south-east tile center (ox, oy)
  const cw = 104,
    ch = 112,
    ox = 72,
    oy = 88;
  const { canvas, r, outlineBox, oval, line, steelPot } = makeCanvas(cw, ch, ox, oy);
  const t = TILE;
  const wood = "#96613e";
  const woodHi = "#ba8054";
  const woodDk = "#623d26";

  // Helper: draw 2.5D top-down box anchored by SE tile center (0,0)
  const box2d = (
    wTiles: number,
    hTiles: number,
    heightPx: number,
    topCol: string,
    frontCol: string,
  ) => {
    const x0 = -(wTiles - 0.5) * t + 1;
    const y1 = 0.5 * t - 1;
    const w = wTiles * t - 2;
    const d = hTiles * t - 2;
    const y0 = y1 - d;

    // Front vertical face
    outlineBox(x0, y1 - heightPx, w, heightPx, frontCol);
    // Top horizontal face lifted by heightPx
    outlineBox(x0, y0 - heightPx, w, d, topCol);
    // Subtle top edge highlight
    r(x0 + 1, y0 - heightPx + 1, w - 2, 1, "rgba(255,255,255,0.28)");
    return { x0, y0: y0 - heightPx, w, d, y1 };
  };

  switch (name) {
    case "bed":
    case "cot": {
      const w = name === "bed" ? 2 : 1;
      const d = name === "bed" ? 3 : 2;
      const b = box2d(w, d, 10, "#f3ecd8", woodDk);
      // Wooden headboard
      outlineBox(b.x0, b.y0 - 6, b.w, 8, wood);
      r(b.x0 + 2, b.y0 - 5, b.w - 4, 2, woodHi);
      // Crisp cream pillows
      for (let i = 0; i < w; i++) {
        const px = b.x0 + 4 + i * (t - 1);
        outlineBox(px, b.y0 + 4, t - 8, 12, CREAM);
        r(px + 2, b.y0 + 13, t - 12, 2, "#cfc3a7");
      }
      // Blanket quilt (teal for bed, maroon/rose for cot)
      const qCol = w === 2 ? RUG_TEAL : RUG_PLUM;
      const qHi = w === 2 ? RUG_TEAL_HI : RUG_PLUM_HI;
      outlineBox(b.x0 + 1, b.y0 + 18, b.w - 2, b.d - 18, qCol);
      r(b.x0 + 2, b.y0 + 19, b.w - 4, 4, CREAM); // Folded sheet top edge
      r(b.x0 + 2, b.y0 + 23, b.w - 4, 2, GOLD);
      // Subtle quilt stitch lines
      for (let gy = b.y0 + 30; gy < b.y0 + b.d - 3; gy += 9) {
        r(b.x0 + 4, gy, b.w - 8, 1, qHi);
      }
      break;
    }

    case "sofa": {
      const b = box2d(3, 1, 10, "#c85d52", "#8d3533");
      // Backrest
      outlineBox(b.x0, b.y0 - 9, b.w, 10, "#a84440");
      r(b.x0 + 2, b.y0 - 8, b.w - 4, 3, "#e07b6c");
      // Three distinct cushions + plastic-wrap sheen hint
      for (let i = 0; i < 3; i++) {
        const cx = b.x0 + 4 + i * 21;
        outlineBox(cx, b.y0 + 2, 20, b.d - 4, "#dc6e5e");
        r(cx + 2, b.y0 + 4, 14, 1, "rgba(255,255,255,0.45)");
        r(cx + 4, b.y0 + 5, 10, 1, "rgba(255,255,255,0.22)");
      }
      // Armrests
      outlineBox(b.x0 - 1, b.y0 - 2, 5, b.d + 2, wood);
      outlineBox(b.x0 + b.w - 4, b.y0 - 2, 5, b.d + 2, wood);
      // Golden cushion & tiny black TV remote
      outlineBox(b.x0 + 6, b.y0 + 3, 9, 8, GOLD);
      r(b.x0 + 44, b.y0 + 6, 6, 3, OUT);
      r(b.x0 + 45, b.y0 + 7, 1, 1, ROSE);
      break;
    }

    case "table":
    case "desk": {
      const w = name === "table" ? 3 : 2;
      const d = name === "table" ? 2 : 1;
      const b = box2d(w, d, 9, woodHi, wood);
      if (w === 3) {
        // Dining table steel plates & tiffin vessels
        for (let i = 0; i < 3; i++) {
          const px = b.x0 + 13 + i * 21;
          oval(px, b.y0 + 18, 6, 4, OUT);
          oval(px, b.y0 + 18, 5, 3, STEEL_HI);
          oval(px, b.y0 + 18, 2, 1, GOLD);
        }
        steelPot(b.x0 + 24, b.y0 + 9);
        steelPot(b.x0 + 48, b.y0 + 32);
      } else {
        // Study desk with open laptop & notebook
        outlineBox(b.x0 + 6, b.y0 + 4, 16, 11, "#2a3038");
        r(b.x0 + 8, b.y0 + 6, 12, 7, "#64b6c4");
        r(b.x0 + 9, b.y0 + 7, 6, 1, CREAM);
        outlineBox(b.x0 + 27, b.y0 + 6, 12, 9, CREAM);
        r(b.x0 + 29, b.y0 + 9, 8, 1, "#5c6873");
        r(b.x0 + 29, b.y0 + 11, 6, 1, ROSE);
      }
      break;
    }

    case "tv": {
      const b = box2d(1, 1, 8, wood, woodDk);
      // Wide bezel TV screen facing player
      outlineBox(b.x0 + 1, b.y0 - 15, b.w - 2, 15, "#23262e");
      r(b.x0 + 3, b.y0 - 13, b.w - 6, 11, frame ? "#6ec0e6" : "#f5bc66");
      r(b.x0 + 3, b.y0 - 5, b.w - 6, 3, frame ? "#428b52" : ROSE);
      r(b.x0 + 4, b.y0 - 12, 4, 2, CREAM);
      // Red standby LED
      r(b.x0 + b.w - 4, b.y0 - 2, 2, 1, "#ff4d4d");
      break;
    }

    case "wardrobe": {
      // Classic Indian Godrej steel almirah
      const b = box2d(2, 1, 22, "#7c94a3", "#566c7a");
      r(b.x0 + Math.floor(b.w / 2), b.y0 + b.d, 1, 20, OUT);
      // Mirror inset on left door
      outlineBox(b.x0 + 5, b.y0 + b.d + 3, 12, 13, "#b7d9e0");
      line(b.x0 + 7, b.y0 + b.d + 13, b.x0 + 14, b.y0 + b.d + 5, "#ffffff");
      // Brass handles
      r(b.x0 + Math.floor(b.w / 2) - 3, b.y0 + b.d + 8, 2, 4, GOLD);
      r(b.x0 + Math.floor(b.w / 2) + 2, b.y0 + b.d + 8, 2, 4, GOLD);
      break;
    }

    case "fridge": {
      const b = box2d(1, 1, 22, "#e8edf0", "#c9d4db");
      r(b.x0 + 1, b.y0 + b.d + 9, b.w - 2, 1, STEEL_DK);
      // Handles & colorful fridge magnets
      r(b.x0 + b.w - 4, b.y0 + b.d + 3, 2, 4, STEEL_DK);
      r(b.x0 + b.w - 4, b.y0 + b.d + 12, 2, 5, STEEL_DK);
      r(b.x0 + 4, b.y0 + b.d + 3, 3, 3, ROSE);
      r(b.x0 + 9, b.y0 + b.d + 5, 3, 2, GOLD);
      r(b.x0 + 5, b.y0 + b.d + 13, 4, 5, CREAM);
      break;
    }

    case "bookcase":
    case "books": {
      const w = name === "books" ? 2 : 1;
      const b = box2d(w, 1, 16, woodHi, woodDk);
      for (let sy = 0; sy < 2; sy++) {
        const yRow = b.y0 + b.d + 2 + sy * 7;
        r(b.x0 + 2, yRow, b.w - 4, 5, "#2b1c14");
        for (let bx = b.x0 + 3; bx < b.x0 + b.w - 4; bx += 4) {
          r(bx, yRow + 1, 3, 4, [ROSE, TEAL, GOLD, "#5a86b8", LEAF_HI][(bx + sy) % 5]);
        }
      }
      break;
    }

    case "rack": {
      const b = box2d(1, 1, 11, wood, woodDk);
      for (let row = 0; row < 2; row++) {
        const ry = b.y0 + b.d + 2 + row * 5;
        r(b.x0 + 2, ry, b.w - 4, 3, "#301d16");
        r(b.x0 + 4, ry + 1, 5, 2, row ? GOLD : TEAL);
        r(b.x0 + 12, ry + 1, 5, 2, row ? ROSE : CREAM);
      }
      break;
    }

    case "chest":
    case "bench": {
      const b = box2d(2, 1, 9, woodHi, wood);
      outlineBox(b.x0 + 4, b.y0 + 3, 14, 10, CREAM);
      r(b.x0 + 6, b.y0 + 5, 10, 2, ROSE);
      steelPot(b.x0 + 30, b.y0 + 12);
      break;
    }

    case "counter": {
      const b = box2d(3, 1, 12, "#d8dee0", "#7c8d94");
      steelPot(b.x0 + 12, b.y0 + 12);
      steelPot(b.x0 + 30, b.y0 + 10);
      steelPot(b.x0 + 52, b.y0 + 13);
      break;
    }

    case "stove": {
      const b = box2d(2, 1, 11, STEEL, "#4d5c66");
      // Two gas burners
      for (const bx of [b.x0 + 12, b.x0 + 32]) {
        oval(bx, b.y0 + 11, 5, 4, OUT);
        oval(bx, b.y0 + 11, 3, 2, "#354047");
      }
      // Pressure cooker on left burner
      steelPot(b.x0 + 12, b.y0 + 12);
      r(b.x0 + 11, b.y0 + 4, 3, 3, OUT);
      r(b.x0 + 17, b.y0 + 7, 6, 2, OUT);
      break;
    }

    case "sink": {
      const b = box2d(1, 1, 11, "#d9e3e8", "#6f8691");
      outlineBox(b.x0 + 3, b.y0 + 4, b.w - 6, b.d - 8, "#8fb2c4");
      r(b.x0 + 6, b.y0 + 7, b.w - 12, 4, "#c5e2f0");
      // Chrome faucet arc
      r(b.x0 + 9, b.y0 - 4, 4, 9, STEEL_HI);
      r(b.x0 + 9, b.y0 - 4, 4, 1, OUT);
      r(b.x0 + 8, b.y0 + 3, 6, 2, OUT);
      break;
    }

    case "mixer": {
      const b = box2d(1, 1, 10, "#e8dfd5", "#8a7c70");
      // Classic Indian red/cream mixer base + steel jar
      outlineBox(b.x0 + 5, b.y0 + 7, 12, 9, ROSE);
      r(b.x0 + 8, b.y0 + 12, 6, 2, CREAM);
      steelPot(b.x0 + 11, b.y0 + 7);
      oval(b.x0 + 11, b.y0 + 1, 4, 2, OUT);
      break;
    }

    case "gate": {
      // Iconic wrought-iron Tamil apartment gate with marigold & mango-leaf toran
      const x0 = -10,
        y0 = -28;
      // Pillars
      outlineBox(x0 - 4, y0, 7, 42, "#c89f6d");
      outlineBox(x0 + 17, y0, 7, 42, "#c89f6d");
      // Iron grille bars
      for (let gx = x0 + 4; gx < x0 + 17; gx += 4) {
        r(gx, y0 + 5, 2, 34, "#2d2f36");
      }
      // Horizontal latch bars
      r(x0 + 2, y0 + 10, 16, 2, "#1c1f24");
      r(x0 + 2, y0 + 26, 16, 2, "#1c1f24");
      // Brass padlock latch
      outlineBox(x0 + 8, y0 + 21, 5, 6, GOLD);
      // Top beam + marigold & mango-leaf festive toran
      outlineBox(x0 - 5, y0 - 4, 30, 6, wood);
      for (let i = 0; i < 6; i++) {
        r(x0 - 2 + i * 5, y0 + 1, 3, 4, LEAF);
        r(x0 - 1 + i * 5, y0 + 2, 2, 2, i % 2 ? GOLD : ROSE);
      }
      break;
    }

    case "plant": {
      // Crisp DS Gen 5 potted plant (just like ref #5!)
      oval(0, 7, 6, 3, OUT);
      r(-5, 0, 11, 7, "#b8553b");
      r(-4, 1, 3, 5, "#db7d5a");
      outlineBox(-6, -2, 13, 3, "#d16c49");
      oval(-4, -6, 5, 4, OUT);
      oval(4, -6, 5, 4, OUT);
      oval(0, -10, 6, 5, OUT);
      oval(-4, -6, 4, 3, LEAF);
      oval(4, -6, 4, 3, "#3c7c41");
      oval(0, -10, 5, 4, LEAF_HI);
      r(-2, -12, 3, 2, "#a7db76");
      break;
    }

    case "slippers": {
      for (const sx of [-4, 4]) {
        oval(sx, 2, 3, 5, OUT);
        oval(sx, 1, 2, 4, "#357894");
        line(sx - 2, 2, sx, -1, CREAM);
        line(sx, -1, sx + 2, 2, CREAM);
      }
      break;
    }

    case "lunchbox": {
      oval(0, 4, 7, 3, OUT);
      outlineBox(-6, -3, 13, 7, STEEL);
      r(-5, -1, 11, 2, STEEL_HI);
      outlineBox(-6, -7, 13, 5, ROSE);
      r(-2, -9, 5, 2, GOLD);
      break;
    }

    case "tumbler": {
      if (frame) {
        // Knocked sideways on the floor
        outlineBox(-5, -2, 10, 6, STEEL);
        r(-4, -1, 8, 2, STEEL_HI);
        oval(5, 1, 2, 3, STEEL_DK);
      } else {
        // Upright gleaming steel tumbler
        steelPot(0, 2);
      }
      break;
    }
  }

  return canvas;
}

// Crisp DS Gen 5 (Pokémon B&W) chibi character sprites — 4 directions x walk/crouch/blink.
// Canvas kept 48x56 centered at (24,50) to preserve crisp depth & existing draw hooks.
export function person(id: string, f: number, back: boolean) {
  const { canvas, r, oval } = makeCanvas(48, 56, 24, 50);

  const hero = id === "student";
  const dad = id === "appa";
  const amma = id === "amma";
  const sibling = id === "sibling";
  const chithi = id === "chithi";
  const female = amma || sibling || chithi;
  const sari = amma || chithi;

  const skin = "#cf8258";
  const skinHi = "#e8a376";
  const hair = dad ? "#332e33" : "#1f1921";
  const hairHi = dad ? "#7c777f" : "#3d3342";

  const shirt = hero
    ? "#3673b0"
    : dad
      ? "#efe4c6"
      : amma
        ? "#8f2238"
        : sibling
          ? "#3b8c82"
          : "#7a233d";
  const shirtShade = hero
    ? "#224a78"
    : dad
      ? "#cbb992"
      : amma
        ? "#611324"
        : sibling
          ? "#245d56"
          : "#521327";
  const accent = sari ? GOLD : hero ? "#f2ebd4" : dad ? "#6b5442" : "#e8a845";
  const pants = dad ? "#54473e" : hero ? "#2c3442" : "#38485c";

  // Walk cycle bob & alternating leg swing (frames: 0 idle, 1 left, 2 right, 3 crouch, 4 blink)
  const stepL = f === 1 ? -2 : f === 2 ? 2 : 0;
  const stepR = -stepL;
  const crouchY = f === 3 ? 4 : 0;
  const bob = f === 1 || f === 2 ? -1 : 0;
  const by = crouchY + bob;

  // Crisp oval contact shadow directly beneath feet
  oval(0, 0, 8, 3, "rgba(18, 12, 16, 0.34)");

  // Feet / Legs
  if (sari) {
    // Draped saree skirt
    r(-7, -9 + by, 14, 8 - crouchY, OUT);
    r(-6, -8 + by, 12, 6 - crouchY, shirtShade);
    r(-6, -3 + by, 12, 2, GOLD); // Zari bottom border
    r(-5, -1, 4, 2, OUT);
    r(1, -1, 4, 2, OUT);
  } else {
    // Two distinct animated chibi legs
    r(-6, -7 + by + Math.max(0, stepL), 5, 6 - Math.max(0, stepL), OUT);
    r(-5, -6 + by + Math.max(0, stepL), 3, 4 - Math.max(0, stepL), pants);
    r(1, -7 + by + Math.max(0, stepR), 5, 6 - Math.max(0, stepR), OUT);
    r(2, -6 + by + Math.max(0, stepR), 3, 4 - Math.max(0, stepR), pants);
    // Shoes / feet
    r(-6, -2 + Math.min(0, stepL), 5, 2, OUT);
    r(-5, -2 + Math.min(0, stepL), 3, 1, hero ? "#d64e45" : "#403530");
    r(1, -2 + Math.min(0, stepR), 5, 2, OUT);
    r(2, -2 + Math.min(0, stepR), 3, 1, hero ? "#d64e45" : "#403530");
  }

  // Torso (compact chibi proportions ~1:1 head to body!)
  r(-7, -16 + by, 14, 10, OUT);
  r(-6, -15 + by, 12, 8, shirt);
  r(-6, -15 + by, 3, 8, shirtShade);
  r(3, -15 + by, 3, 8, shirtShade);

  // Arms swinging opposite stride
  r(-9, -15 + by - Math.sign(stepL), 3, 7, OUT);
  r(-8, -14 + by - Math.sign(stepL), 2, 4, shirt);
  r(-8, -10 + by - Math.sign(stepL), 2, 2, skin);
  r(6, -15 + by - Math.sign(stepR), 3, 7, OUT);
  r(6, -14 + by - Math.sign(stepR), 2, 4, shirt);
  r(6, -10 + by - Math.sign(stepR), 2, 2, skin);

  // Outfit signature details
  if (hero) {
    // Hoodie/pyjama centre zip + tiny satchel strap
    r(-1, -15 + by, 2, 7, accent);
    r(-5, -14 + by, 10, 1, "#2a5d91");
  } else if (sari) {
    // Diagonal gold-bordered pallu sash
    r(-5, -15 + by, 3, 2, accent);
    r(-2, -13 + by, 3, 2, accent);
    r(1, -11 + by, 3, 2, accent);
  } else if (dad) {
    // Shirt collar & pocket
    r(-2, -15 + by, 4, 2, "#cfc0a0");
    r(2, -13 + by, 3, 3, shirtShade);
  } else if (sibling) {
    // Casual tee neck ring
    r(-3, -15 + by, 6, 1, CREAM);
  }

  // Head (Big expressive DS Gen 5 chibi head — ~16x15 inside outline!)
  const hy = -29 + by;
  // Hair outer silhouette
  oval(0, hy + 5, 9, 8, OUT);
  oval(0, hy + 6, 8, 6, hair);
  // Face skin
  if (!back) {
    oval(0, hy + 7, 6, 5, skin);
    r(-4, hy + 4, 8, 5, skinHi);
  } else {
    oval(0, hy + 6, 7, 6, hair);
    r(-4, hy + 2, 8, 2, hairHi);
  }

  // Hair crown & iconic silhouette per character
  oval(0, hy + 1, 8, 4, OUT);
  oval(0, hy + 2, 7, 3, hair);
  r(-4, hy + 1, 5, 1, hairHi);
  r(-7, hy + 3, 2, 5, hair);
  r(5, hy + 3, 2, 5, hair);

  if (hero) {
    // Messy student tufts + cool spiky hair fringe
    r(-6, hy - 1, 3, 3, OUT);
    r(-5, hy, 2, 2, hair);
    r(3, hy - 1, 3, 3, OUT);
    r(3, hy, 2, 2, hair);
    r(-2, hy + 2, 4, 2, hair);
  } else if (amma) {
    // Hair bun + white jasmine (mallipoo) flowers on side!
    oval(7, hy + 6, 3, 3, OUT);
    oval(7, hy + 6, 2, 2, CREAM);
    r(6, hy + 4, 2, 2, CREAM);
    r(6, hy + 8, 2, 2, "#ede4cc");
  } else if (sibling) {
    // Side ponytail peeking out
    r(6, hy + 4, 4, 7, OUT);
    r(7, hy + 5, 2, 5, hair);
  } else if (chithi) {
    // Gold jhumka earrings peeking under hair
    r(-7, hy + 9, 2, 3, GOLD);
    r(5, hy + 9, 2, 3, GOLD);
  }

  // Eyes & Face details (front-facing)
  if (!back) {
    const blink = f === 4;
    if (blink) {
      r(-4, hy + 7, 2, 1, OUT);
      r(2, hy + 7, 2, 1, OUT);
    } else {
      // Crisp vertical DS-style eyes with 1px white catchlight
      r(-4, hy + 6, 2, 3, OUT);
      r(-4, hy + 6, 1, 1, "#ffffff");
      r(2, hy + 6, 2, 3, OUT);
      r(2, hy + 6, 1, 1, "#ffffff");
    }

    if (dad) {
      // Rectangular reading glasses + neat Tamil moustache
      r(-5, hy + 5, 4, 1, "#5c524b");
      r(1, hy + 5, 4, 1, "#5c524b");
      r(-1, hy + 6, 2, 1, "#5c524b");
      r(-3, hy + 10, 6, 1, OUT);
    } else if (amma || chithi) {
      // Small maroon bindi
      r(0, hy + 4, 1, 1, ROSE);
    } else if (sibling) {
      // Subtle smug smirk
      r(-1, hy + 10, 3, 1, "#70352e");
      r(2, hy + 9, 1, 1, "#70352e");
    }
  } else if (female) {
    // Back hair bun / ribbon detail
    oval(0, hy + 8, 4, 3, OUT);
    oval(0, hy + 8, 3, 2, amma ? CREAM : hair);
  }

  return canvas;
}

export function fanArt(frame: number) {
  const { canvas, r, oval } = makeCanvas(64, 64, 32, 32);
  // Subtle rotating ceiling fan shadow silhouette in 2.5D top-down
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + (frame * Math.PI) / 12;
    for (let d = 5; d <= 22; d += 2) {
      const bx = Math.round(Math.cos(a) * d);
      const by = Math.round(Math.sin(a) * d);
      r(bx - 1, by - 1, 3, 3, "rgba(28, 18, 22, 0.16)");
    }
  }
  oval(0, 0, 3, 3, "rgba(28, 18, 22, 0.2)");
  return canvas;
}
