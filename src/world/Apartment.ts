import Phaser from "phaser";
import { createSim } from "../sim";
import { mountUI } from "../ui";
import { balance } from "../shared/config";
import type {
  Config,
  Frame,
  View,
  Point,
  Command,
  Target,
} from "../shared/types";
import {
  grid,
  Clock,
  p,
  distance,
  move,
  nearest,
  furniture,
  rooms,
} from "./grid";
import { iso, floorArt, objectArt, person, fanArt } from "./art";
const hint: Record<Target, string> = {
  gate: "Gate • Leave home",
  sink: "Sink • Wash lunchbox",
  lunchbox: "Take lunchbox • Earn trust at the sink",
  slippers: "Equip slippers • Halve noise",
  mixer: "Start mixer • Mask steps for 8s",
  amma: "Amma • Ask permission",
  appa: "Appa • Talk",
  sibling: "Sibling • Negotiate diversion",
  chithi: "Chithi • Talk",
  tumbler: "Avoid clatter",
};
type Image = Phaser.GameObjects.Image;
const controls = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "KeyC",
  "KeyE",
  "Escape",
  "KeyR",
];
export class Apartment extends Phaser.Scene {
  private ui!: ReturnType<typeof mountUI>;
  private sim?: ReturnType<typeof createSim>;
  private config?: Config;
  private view: View | null = null;
  private player = { ...grid.spawn };
  private clock = new Clock();
  private held = new Set<string>();
  private use = false;
  private paused = false;
  private gait: Frame["gait"] = "idle";
  private direction = p(1, 0);
  private elapsed = 0;
  private stride = 0;
  private lastCue = 0;
  private fallen = false;
  private rings: { pos: Point; radius: number; time: number; loud: boolean }[] =
    [];
  private people = new Map<string, Image>();
  private objects = new Map<string, Image>();
  private solids: { sprite: Image; pos: Point }[] = [];
  private fx!: Phaser.GameObjects.Graphics;
  private signs!: Phaser.GameObjects.Graphics;
  private tag!: Phaser.GameObjects.Text;
  private fan!: Image;
  private lastPos = new Map<string, Point>();
  private placeObject = (pos: Point, key: string) => {
    const q = iso(pos);
    return this.add
      .image(q.x, q.y, key)
      .setOrigin(0.5, 112 / 144)
      .setDepth(q.y + 1);
  };
  create() {
    const texture = (name: string, c: HTMLCanvasElement) => {
      this.textures.addCanvas(name, c);
    };
    texture("home", floorArt());
    this.add.image(-40, -72, "home").setOrigin(0).setDepth(-100);
    for (const [key, x, y] of furniture) {
      if (!this.textures.exists(key)) texture(key, objectArt(key));
      const q = iso(p(x, y));
      const sprite = this.add
        .image(q.x, q.y, key)
        .setOrigin(72 / 104, 88 / 112)
        .setDepth(q.y + 1);
      this.solids.push({ sprite, pos: p(x, y) });
      this.objects.set(key, sprite);
    }
    for (const key of ["slippers", "lunchbox", "tumbler"] as const) {
      texture(key, objectArt(key));
      const q = iso(grid.objects[key]!);
      const sprite = this.add
        .image(q.x, q.y, key)
        .setOrigin(72 / 104, 88 / 112)
        .setDepth(q.y + 1);
      this.objects.set(key, sprite);
    }
    texture("down", objectArt("tumbler", 1));
    texture("news", objectArt("tv", 1));
    for (let i = 0; i < 8; i++) texture("fan" + i, fanArt(i));
    this.fan = this.add.image(9 * 24, 10 * 24, "fan0").setDepth(600);
    for (const id of ["student", "amma", "appa", "sibling", "chithi"])
      for (let f = 0; f < 5; f++)
        for (const b of [false, true]) texture(id + f + b, person(id, f, b));
    this.fx = this.add.graphics().setDepth(-5);
    this.signs = this.add.graphics().setDepth(700);
    const label = (x: number, y: number, str: string) =>
      this.add
        .text(x, y, str, {
          fontFamily: "monospace",
          fontStyle: "bold",
          fontSize: "8px",
          backgroundColor: "#141118d8",
          color: "#f2e2b8",
          padding: { x: 4, y: 2 },
          resolution: 3,
        })
        .setOrigin(0.5)
        .setDepth(620);
    [
      [4.2, 5.2],
      [9.6, 5.8],
      [19.5, 5.3],
      [7.2, 12.1],
      [20.0, 14.1],
    ].forEach(([x, y], i) => {
      const q = iso(p(x, y));
      label(q.x, q.y, rooms[i]);
    });
    this.tag = label(0, 0, "");
    this.ui = mountUI(document.getElementById("ui")!, this.command);
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.blur);
    document.addEventListener("visibilitychange", this.hide);
    this.events.once("shutdown", () => {
      window.removeEventListener("keydown", this.down);
      window.removeEventListener("keyup", this.up);
      window.removeEventListener("blur", this.blur);
      document.removeEventListener("visibilitychange", this.hide);
      this.sim?.dispose();
      this.ui.dispose();
    });
    this.ui.render(null, false);
    this.draw(0, true);
  }
  private resetKeys() {
    this.clock.clear();
    this.held.clear();
    this.use = false;
    this.gait = "idle";
  }
  private down = (e: KeyboardEvent) => {
    if (!controls.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey)
      return;
    e.preventDefault();
    if (e.repeat || !this.view) return;
    if (e.code === "Escape")
      this.command({ type: this.paused ? "resume" : "pause" });
    else if (e.code === "KeyR" && this.view.phase === "result")
      this.command({ type: "retry" });
    else if (!this.paused && this.view.phase === "playing") {
      if (e.code === "KeyE" && !this.held.has(e.code)) this.use = true;
      this.held.add(e.code);
    }
  };
  private up = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };
  private blur = () => this.command({ type: "pause" });
  private hide = () => {
    if (document.hidden) this.blur();
  };
  private command = (c: Command) => {
    if (c.type === "start" || c.type === "new" || c.type === "retry") {
      if (c.type !== "start" && !this.config) return;
      this.sim?.dispose();
      this.resetKeys();
      this.paused = false;
      this.rings = [];
      this.lastCue = 0;
      this.fallen = false;
      this.elapsed = 0;
      this.stride = 0;
      this.lastPos.clear();
      const cfg = c.type === "start" ? c.config : this.config!;
      this.config = {
        ...cfg,
        runId: crypto.randomUUID(),
        seed:
          c.type === "new"
            ? (cfg.seed + 1 + Math.floor(Math.random() * 2147483646)) >>> 0
            : cfg.seed,
      };
      this.sim = createSim(this.config, grid);
      this.player = { ...grid.spawn };
      this.direction = p(1, 0);
      this.cameras.main.resetFX();
      this.tick();
      this.draw(0, true);
    } else if (this.view) {
      if (c.type === "choice" && !this.paused && this.view.phase === "choice")
        this.tick(c.id);
      if (
        (c.type === "pause" || c.type === "resume") &&
        this.view.phase !== "result"
      ) {
        this.resetKeys();
        this.paused = c.type === "pause" || document.hidden;
      }
      this.present();
    }
  };
  private tick(choice?: string) {
    const key = (...keys: string[]) =>
      Number(keys.some((k) => this.held.has(k)));
    const d = p(
      key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft"),
      key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp"),
    );
    if (d.x || d.y) this.direction = d;
    this.gait =
      d.x || d.y
        ? key("KeyC")
          ? "crouch"
          : key("ShiftLeft", "ShiftRight")
            ? "run"
            : "walk"
        : "idle";
    const before = this.player;
    this.player = move(before, d, this.gait);
    if (before === this.player) this.gait = "idle";
    const target =
      this.use && this.view ? nearest(this.player, this.view) : null;
    this.use = false;
    const dt = choice === undefined ? balance.tick : 0;
    this.view = this.sim!.step({
      dt,
      gait: this.gait,
      player: { ...this.player },
      actions:
        choice !== undefined
          ? [{ type: "choice", id: choice }]
          : target
            ? [{ type: "interact", target }]
            : [],
    });
    if (this.view.phase !== "playing") this.resetKeys();
    for (const a of this.view.alerts)
      if (a.id > this.lastCue) {
        this.lastCue = a.id;
        const loud = a.cue === "clatter";
        if (loud) {
          this.fallen = true;
          this.cameras.main.flash(240, 255, 85, 46);
        }
        if (a.pos && a.radius)
          this.rings.push({
            pos: { ...a.pos },
            radius: a.radius,
            time: this.elapsed,
            loud,
          });
      }
  }
  private present() {
    const v = this.view;
    if (v?.phase === "playing") {
      const t = nearest(this.player, v);
      const effect =
        t === "sink"
          ? v.items.includes("washed")
            ? "Sink • Already washed"
            : !v.items.includes("lunchbox")
              ? "Sink • Bring the lunchbox"
              : hint.sink
          : hint[t];
      const cover = [7, 8, 9].some(
        (x) => distance(this.player, p(x, 11)) < 1.55,
      );
      this.ui.render(
        {
          ...v,
          prompt: t
            ? "E  " + effect
            : cover
              ? "◆ Sofa cover • C to crouch"
              : v.prompt,
        },
        this.paused,
      );
    } else this.ui.render(v, this.paused);
  }
  update(_time: number, ms: number) {
    const dt = Math.min(ms / 1000, 0.1);
    if (!this.paused && (!this.view || this.view.phase === "playing")) {
      this.elapsed += dt;
      if (this.view) this.clock.advance(dt, () => this.tick());
    }
    this.draw(dt);
    this.present();
  }
  private draw(dt: number, snap = false) {
    const cam = this.cameras.main,
      q = iso(this.player),
      t = this.elapsed;
    const zoom = Phaser.Math.Clamp(
      Math.min(
        cam.width / (cam.width < cam.height ? 220 : 480),
        cam.height / 270,
      ),
      1.35,
      3.5,
    );
    cam.setZoom(zoom);
    const x = q.x - (this.view ? 0 : (cam.width / zoom) * 0.14),
      y = q.y - 6;
    const k = snap ? 1 : 1 - Math.exp(-12 * dt);
    cam.centerOn(
      Phaser.Math.Linear(cam.scrollX + cam.width / 2, x, k),
      Phaser.Math.Linear(cam.scrollY + cam.height / 2, y, k),
    );
    const v = this.view,
      fx = this.fx.clear(),
      sign = this.signs.clear();
    const items = v?.items ?? [];
    this.objects
      .get("lunchbox")!
      .setVisible(!items.includes("lunchbox") && !items.includes("washed"));
    this.objects.get("slippers")!.setVisible(!items.includes("slippers"));
    const cup = this.objects.get("tumbler")!,
      tv = this.objects.get("tv")!;
    const cupBaseY = iso(grid.objects.tumbler!).y;
    const impact = this.rings.find((a) => a.loud);
    const slow = impact && t - impact.time < 0.55;
    if (!this.paused && v?.phase === "playing")
      this.stride += dt * (slow ? 2 : this.gait === "run" ? 11 : 7);
    cup
      .setDepth(slow ? 650 : cupBaseY + 1)
      .setTexture(this.fallen ? "down" : "tumbler")
      .setAngle(slow ? (t - impact.time) * 650 : 0)
      .setY(
        cupBaseY - (slow ? Math.sin(((t - impact.time) * Math.PI) / 0.55) * 14 : 0),
      );
    tv.setTexture(Math.floor(t * 2) % 2 ? "tv" : "news");
    this.fan
      .setTexture("fan" + (Math.floor(t * 10) % 8))
      .setAlpha(Math.hypot(q.x - 9 * 24, q.y - 10 * 24) < 38 ? 0.25 : 0.7);
    for (const { sprite } of this.solids)
      sprite.setAlpha(
        Math.abs(sprite.x - q.x) < 18 && sprite.y > q.y && sprite.y - q.y < 30
          ? 0.65
          : 1,
      );
    // Warm sunlit dust motes under the three north barred windows
    for (const [X, Y] of [
      [3 * 24, 1 * 24],
      [12 * 24, 1 * 24],
      [20 * 24, 1 * 24],
    ])
      for (let j = 0; j < 10; j++)
        fx.fillStyle(0xfff5be, 0.35 + 0.25 * Math.sin(j + t)).fillRect(
          X + Math.sin(j * 7 + t * 0.4) * 26,
          Y + ((j * 11 + t * 3.5) % 42) - 18,
          1,
          1,
        );
    this.rings = this.rings.filter((a) => t - a.time < (a.loud ? 1.15 : 0.48));
    for (const a of this.rings) {
      const b = iso(a.pos),
        s = (t - a.time) / (a.loud ? 1.15 : 0.48),
        r = a.radius * 24 * 2 * Math.sqrt(s);
      sign
        .lineStyle(a.loud ? 2 : 1, a.loud ? 0xd54437 : 0xffe99a, 1 - s)
        .strokeCircle(b.x, b.y, r / 2);
    }
    for (const image of this.people.values()) image.setVisible(false);
    const actor = (id: string, pos: Point, d: Point, walking: boolean) => {
      const a = iso(pos),
        back = d.y < -0.25 && Math.abs(d.y) >= Math.abs(d.x) * 0.7;
      const f =
        id === "student" && this.held.has("KeyC")
          ? 3
          : walking
            ? 1 + (Math.floor(this.stride) % 2)
            : t % 3.6 < 0.13
              ? 4
              : 0;
      const key = id + f + back;
      let sprite = this.people.get(id);
      if (!sprite) {
        sprite = this.add.image(0, 0, key).setOrigin(0.5, 50 / 56);
        this.people.set(id, sprite);
      }
      sprite
        .setAlpha(
          id !== "student" &&
            Math.abs(a.x - q.x) < 14 &&
            a.y >= q.y &&
            a.y - q.y < 26
            ? 0.58
            : 1,
        )
        .setTexture(key)
        .setVisible(true)
        .setPosition(Math.round(a.x), Math.round(a.y))
        .setFlipX(d.x < -0.2)
        .setDepth(a.y + 2);
    };
    for (const o of v?.actors ?? []) {
      const a = iso(o.pos),
        angle = (o.facingDeg * Math.PI) / 180,
        old = this.lastPos.get(o.id);
      actor(
        o.id,
        o.pos,
        p(Math.cos(angle), Math.sin(angle)),
        !!old && distance(old, o.pos) > 0.001,
      );
      this.lastPos.set(o.id, { ...o.pos });
      if (o.id !== "sibling") {
        const color = o.suspicion > 0 ? 0xd54437 : 0xf4c864;
        const rays = [a];
        for (let j = -12; j <= 12; j++) {
          const rad = angle + (j * Math.PI) / 48;
          let end = a;
          for (
            let i = 0.25;
            i <= balance.vision[this.config!.difficulty];
            i += 0.25
          ) {
            const point = p(
              o.pos.x + Math.cos(rad) * i,
              o.pos.y + Math.sin(rad) * i,
            );
            if (grid.blocked(o.pos, point, "sight")) break;
            end = iso(point);
          }
          rays.push(end);
        }
        fx.fillStyle(color, 0.2).fillPoints(rays, true);
        fx.lineStyle(0.8, color, 0.65).strokePoints(rays, true);
        if (o.suspicion > 0)
          sign
            .fillStyle(color)
            .fillRect(a.x - 9, a.y - 36, (18 * o.suspicion) / 100, 2);
      }
    }
    fx.lineStyle(1, 0xffe99a, 0.85).strokeEllipse(q.x, q.y, 18, 9);
    actor("student", this.player, this.direction, this.gait !== "idle");
    for (const id of [
      "slippers",
      "lunchbox",
      "gate",
      "mixer",
      "sink",
    ] as const) {
      const sprite = this.objects.get(id)!;
      if (!sprite.visible) continue;
      const x = sprite.x,
        y =
          sprite.y -
          (id === "gate" ? 34 : id === "sink" || id === "mixer" ? 24 : 14) +
          Math.sin(t * 4) * 2;
      sign
        .fillStyle(0x1b1418)
        .fillTriangle(x - 4, y - 4, x + 4, y - 4, x, y + 2)
        .fillStyle(0xffde6a)
        .fillTriangle(x - 3, y - 4, x + 3, y - 4, x, y);
    }
    const target = v && nearest(this.player, v);
    this.tag
      .setVisible(!!target)
      .setText(target ? target.toUpperCase() : "")
      .setPosition(q.x, q.y - 38);
  }
}
