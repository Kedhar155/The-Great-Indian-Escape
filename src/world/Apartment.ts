import { createHouse, rootGrid } from "./house";
import { HouseLayer } from "./HouseLayer";
import { dog } from "./houseArt";
import {
  isLegacy,
  isCampaignView,
  nearestTarget,
  candidates,
  type Config,
  type House,
  type Site,
} from "../shared/v2";
import { nextRun } from "./run";
import Phaser from "phaser";
import { createSim } from "../sim";
import { mountUI } from "../ui";
import { balance } from "../shared/config";
import type {
  Grid,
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
  private house?: House;
  private layer!: HouseLayer;
  private legacy: (Image | Phaser.GameObjects.Text)[] = [];
  private targets: Site[] = [];
  private reduced = false;
  constructor(
    private campaign?: (
      config: Config,
      grid: Grid,
    ) => ReturnType<typeof createSim>,
    private preset?: Config["level"],
  ) {
    super("Apartment");
  }
  private get local() {
    return (
      this.house?.floors[this.view?.run?.area ?? this.house.start.area] ?? grid
    );
  }
  private accept(v: View) {
    this.view = v;
    if (!this.house) return;
    if (!isCampaignView(v) || !this.house.floors[v.run.area])
      throw Error("Missing campaign area or View.run");
    this.player = p(v.run.player.x, v.run.player.y);
    this.targets = candidates(this.house, v);
    if (
      this.layer.show(this.house, v.run.area, this.config?.level === "midnight")
    ) {
      this.rings = [];
      this.lastPos.clear();
      this.walkingUntil.clear();
      this.transition = true;
    }
  }
  private transition = false;
  private previous?: Image;
  private changedAt = 0;
  // Copy the last rendered frame once. It stays in screen space during the camera snap.
  private captureFloor() {
    const canvas = this.game.canvas;
    const id = "previous-floor";
    const texture = this.textures.exists(id)
      ? (this.textures.get(id) as Phaser.Textures.CanvasTexture)
      : this.textures.createCanvas(id, canvas.width, canvas.height)!;
    texture.setSize(canvas.width, canvas.height);
    texture.context.drawImage(canvas, 0, 0);
    texture.refresh();
    this.previous ??= this.add.image(0, 0, id).setScrollFactor(0).setDepth(900);
    this.changedAt = this.elapsed;
    this.previous.setVisible(true);
  }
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
  private walkingUntil = new Map<string, number>();
  private viewportWidth = 0;
  private viewportHeight = 0;
  private roomLabels: Phaser.GameObjects.Text[] = [];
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
    this.legacy.push(
      this.add.image(-560, -180, "home").setOrigin(0).setDepth(-100),
    );
    for (const [key, x, y] of furniture) {
      if (!this.textures.exists(key)) texture(key, objectArt(key));
      const sprite = this.placeObject(p(x, y), key);
      this.solids.push({ sprite, pos: p(x, y) });
      this.objects.set(key, sprite);
    }
    for (const key of ["slippers", "lunchbox", "tumbler"] as const) {
      texture(key, objectArt(key));
      this.objects.set(key, this.placeObject(grid.objects[key]!, key));
    }
    texture("down", objectArt("tumbler", 1));
    texture("news", objectArt("tv", 1));
    for (let i = 0; i < 8; i++) texture("fan" + i, fanArt(i));
    this.fan = this.add.image(-52, 94, "fan0").setDepth(600);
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
          fontSize: "9px",
          backgroundColor: "#331e36de",
          color: "#ffe29a",
          padding: { x: 4, y: 2 },
          resolution: 3,
        })
        .setOrigin(0.5)
        .setDepth(620);
    [
      [4, 0],
      [12, 0],
      [20, 0],
      [3, 8],
      [19, 8],
    ].forEach(([x, y], i) => {
      const q = iso(p(x, y));
      this.roomLabels.push(label(q.x, q.y - (i < 3 ? 60 : 13), rooms[i]));
    });
    this.layer = new HouseLayer(this);
    this.legacy.push(
      ...this.solids.map((o) => o.sprite),
      ...this.objects.values(),
      ...this.roomLabels,
      this.fan,
    );
    this.tag = label(0, 0, "");
    this.ui = mountUI(document.getElementById("ui")!, this.command);
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.blur);
    document.addEventListener("visibilitychange", this.hide);
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      window.removeEventListener("keydown", this.down);
      window.removeEventListener("keyup", this.up);
      window.removeEventListener("blur", this.blur);
      document.removeEventListener("visibilitychange", this.hide);
      this.sim?.dispose();
      this.ui.dispose();
    };
    this.events.once("shutdown", dispose);
    this.events.once("destroy", dispose);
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
    if (
      !this.view ||
      (e.target instanceof HTMLInputElement && e.code !== "Escape")
    )
      return;
    if (!controls.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey)
      return;
    e.preventDefault();
    if (e.repeat) return;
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
    if (c.type === "menu") {
      this.sim?.dispose();
      this.sim = undefined;
      this.config = undefined;
      this.view = null;
      this.resetKeys();
      this.paused = false;
      this.layer.clear();
      this.house = undefined;
      this.legacy.forEach((o) => o.setVisible(true));
      this.player = { ...grid.spawn };
      this.rings = [];
      this.cameras.main.resetFX();
      this.draw(0, true);
      this.present();
      return;
    }
    if (c.type === "start" && !this.campaign && !isLegacy(c.config)) return;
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
      this.walkingUntil.clear();
      const cfg = c.type === "start" ? c.config : this.config!;
      this.config = nextRun(
        this.preset
          ? {
              ...cfg,
              level: this.preset,
              seed: c.type === "start" ? 42 : cfg.seed,
            }
          : cfg,
        c.type,
      );
      if (this.campaign) {
        this.house = createHouse(this.config.level === "wedding");
        this.legacy.forEach((o) => o.setVisible(false));
        this.sim = this.campaign(this.config, rootGrid(this.house));
        this.player = { ...this.house.start };
      } else if (isLegacy(this.config)) {
        this.sim = createSim(this.config, grid);
        this.player = { ...grid.spawn };
      } else return;
      this.direction = p(1, 0);
      this.cameras.main.resetFX();
      this.accept(
        this.sim.step({
          area: this.house?.start.area,
          dt: 0,
          player: this.player,
          gait: "idle",
          actions: [],
        }),
      );
      this.draw(0, true);
      this.present();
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
    if (this.view?.phase !== "playing" || this.view.run?.hidden) d.x = d.y = 0;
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
    this.player = move(before, d, this.gait, this.local);
    if (before === this.player) this.gait = "idle";
    const target =
      this.use && !this.house && this.view
        ? nearest(this.player, this.view)
        : null;
    const area = this.view?.run?.area;
    const site =
      this.use && area && this.house
        ? nearestTarget(this.house, { ...this.player, area }, this.targets)
        : undefined;
    this.use = false;
    const dt = choice === undefined ? balance.tick : 0;
    this.accept(
      this.sim!.step({
        area,
        dt,
        gait: this.gait,
        player: { ...this.player },
        actions:
          choice !== undefined
            ? [{ type: "choice", id: choice }]
            : site
              ? [
                  {
                    type: site.kind === "travel" ? "travel" : "use",
                    id: site.id,
                  },
                ]
              : target
                ? [{ type: "interact", target }]
                : [],
      }),
    );
    if (this.view!.phase === "result") this.resetKeys();
    else if (this.view!.phase === "choice") {
      this.held.clear();
      this.gait = "idle";
    }
    for (const a of this.view!.alerts)
      if (a.id > this.lastCue) {
        this.lastCue = a.id;
        if (this.house && a.area !== this.view!.run!.area) continue;
        const loud = a.cue === "clatter";
        if (loud) {
          this.fallen = true;
          if (
            !matchMedia("(prefers-reduced-motion: reduce)").matches &&
            !document.querySelector('[data-reduced-motion="true"]')
          )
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
    if (v?.run && this.house && v.phase === "playing") {
      const s = nearestTarget(this.house, v.run.player, this.targets);
      this.ui.render(
        {
          ...v,
          prompt:
            v.prompt ||
            (s ? "E  " + (v.run.hidden ? "Leave hiding" : s.label) : ""),
        },
        this.paused,
      );
      return;
    }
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
    if (
      !this.paused &&
      (!this.view ||
        this.view.phase === "playing" ||
        (this.house && this.view.phase === "choice"))
    ) {
      this.elapsed += dt;
      if (this.view) this.clock.advance(dt, () => this.tick());
    }
    this.draw(dt);
    this.present();
  }
  private draw(dt: number, snap = false) {
    this.reduced =
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !!document.querySelector('[data-reduced-motion="true"]');
    const snapBeforeTravel = snap;
    if (snap) this.previous?.setVisible(false);
    if (this.transition) {
      this.transition = false;
      snap = true;
      if (!this.reduced && !snapBeforeTravel) this.captureFloor();
    }
    const cam = this.cameras.main,
      q = iso(this.player),
      t = this.elapsed;
    const zoom = Phaser.Math.Clamp(
      Math.min(
        cam.width /
          (this.house
            ? cam.width < cam.height
              ? 230
              : 540
            : cam.width < cam.height
              ? 195
              : 430),
        cam.height / (this.house ? 310 : 255),
      ),
      1.25,
      4,
    );
    cam.setZoom(zoom);
    if (this.previous?.visible) {
      const alpha = 1 - (this.elapsed - this.changedAt) / 0.145;
      this.previous
        .setVisible(alpha > 0 && !this.reduced)
        .setAlpha(Math.max(0, alpha))
        .setPosition(cam.width / 2, cam.height / 2)
        .setDisplaySize(cam.width / zoom, cam.height / zoom);
    }
    const x = q.x - (this.view ? 0 : (cam.width / zoom) * 0.15),
      y =
        q.y -
        (this.house
          ? 10 + Math.min(24, Math.max(0, this.player.y - 12) * 6)
          : 10);
    const resized =
      cam.width !== this.viewportWidth || cam.height !== this.viewportHeight;
    this.viewportWidth = cam.width;
    this.viewportHeight = cam.height;
    const k = snap || resized ? 1 : 1 - Math.exp(-12 * dt);
    cam.centerOn(
      Phaser.Math.Linear(cam.scrollX + cam.width / 2, x, k),
      Phaser.Math.Linear(cam.scrollY + cam.height / 2, y, k),
    );
    const v = this.view,
      fx = this.fx.clear(),
      sign = this.signs.clear();
    for (const label of this.roomLabels)
      label.setAlpha(
        Math.abs(label.x - q.x) < label.width / 2 + 14 &&
          label.y > q.y - 56 &&
          label.y < q.y + 12
          ? 0
          : 1,
      );
    const items = v?.items ?? [];
    if (this.house && v && isCampaignView(v)) {
      if (!this.paused && v.phase === "playing")
        this.stride += dt * (this.gait === "run" ? 11 : 7);
      this.layer.draw(v, this.targets, q, this.reduced ? 0 : t, sign);
    } else {
      this.objects
        .get("lunchbox")!
        .setVisible(!items.includes("lunchbox") && !items.includes("washed"));
      this.objects.get("slippers")!.setVisible(!items.includes("slippers"));
      const cup = this.objects.get("tumbler")!,
        tv = this.objects.get("tv")!;
      const impact = this.rings.find((a) => a.loud);
      const slow = impact && t - impact.time < 0.55;
      if (!this.paused && v?.phase === "playing")
        this.stride += dt * (slow ? 2 : this.gait === "run" ? 11 : 7);
      cup
        .setDepth(slow ? 650 : 121)
        .setTexture(this.fallen ? "down" : "tumbler")
        .setAngle(slow ? (t - impact.time) * 650 : 0)
        .setY(
          120 -
            (slow ? Math.sin(((t - impact.time) * Math.PI) / 0.55) * 14 : 0),
        );
      tv.setTexture(Math.floor(t * 2) % 2 ? "tv" : "news");
      this.fan
        .setTexture("fan" + (Math.floor(t * 12) % 8))
        .setAlpha(Math.hypot(q.x + 52, q.y - 97) < 45 ? 0.25 : 0.95);
      for (const { sprite } of this.solids)
        sprite.setAlpha(
          Math.abs(sprite.x - q.x) < 13 && sprite.y > q.y && sprite.y - q.y < 36
            ? 0.6
            : 1,
        );
      // Animated motes in shafts of sunlight
      for (const [X, Y] of [
        [47, 20],
        [184, 91],
        [339, 168],
        [-45, 21],
        [-175, 88],
      ])
        for (let j = 0; j < 14; j++)
          fx.fillStyle(0xfff9bd, 0.45 + 0.3 * Math.sin(j + t)).fillRect(
            X + Math.sin(j * 7 + t * 0.4) * 22,
            Y + ((j * 13 + t * 4) % 43) - 25,
            1,
            1,
          );
    }
    this.rings = this.rings.filter((a) => t - a.time < (a.loud ? 1.15 : 0.48));
    for (const a of this.rings) {
      const b = iso(a.pos),
        s = (t - a.time) / (a.loud ? 1.15 : 0.48),
        r = a.radius * 45.25 * Math.sqrt(s);
      sign
        .lineStyle(a.loud ? 2 : 1, a.loud ? 0xff5739 : 0xfff8b1, 1 - s)
        .strokeEllipse(b.x, b.y, r, r / 2);
    }
    for (const image of this.people.values()) image.setVisible(false);
    const actor = (id: string, pos: Point, d: Point, walking: boolean) => {
      const a = iso(pos),
        back = d.x + d.y < 0;
      const f =
        id === "student" && this.held.has("KeyC")
          ? 3
          : walking
            ? 1 + (Math.floor(id === "student" ? this.stride : t * 7) % 2)
            : (t + id.length * 0.37) % 3.6 < 0.13
              ? 4
              : 0;
      const model = id.startsWith("guest")
        ? "guest" + (parseInt(id.replace(/\D/g, "") || "0") % 4)
        : id;
      const key = model + f + back;
      if (!this.textures.exists(key))
        this.textures.addCanvas(
          key,
          model === "dog" ? dog(f, back) : person(model, f, back),
        );
      let sprite = this.people.get(id);
      if (!sprite) {
        sprite = this.add.image(0, 0, key).setOrigin(0.5, 50 / 56);
        this.people.set(id, sprite);
      }
      sprite
        .setAlpha(
          id !== "student" &&
            Math.abs(a.x - q.x) < 13 &&
            a.y >= q.y &&
            a.y - q.y < 30
            ? 0.54
            : 1,
        )
        .setTexture(key)
        .setVisible(true)
        .setPosition(Math.round(a.x), Math.round(a.y))
        .setFlipX(d.x < d.y)
        .setDepth(a.y + 2);
    };
    for (const o of v?.actors ?? []) {
      if (this.house && o.area !== v?.run?.area) continue;
      const a = iso(o.pos),
        angle = (o.facingDeg * Math.PI) / 180,
        old = this.lastPos.get(o.id);
      if (old && distance(old, o.pos) > 0.001)
        this.walkingUntil.set(o.id, t + balance.think);
      actor(
        o.id,
        o.pos,
        p(Math.cos(angle), Math.sin(angle)),
        t < (this.walkingUntil.get(o.id) ?? 0),
      );
      this.lastPos.set(o.id, { ...o.pos });
      if (o.id !== "sibling" && !o.id.startsWith("guest")) {
        const color = o.suspicion > 0 ? 0xff523a : 0xffde77;
        const detailed =
          !this.house || !["hard", "parents"].includes(this.config!.difficulty);
        const rays = [a];
        if (detailed)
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
              if (this.local.blocked(o.pos, point, "sight")) break;
              end = iso(point);
            }
            rays.push(end);
          }
        if (
          this.house &&
          ["hard", "parents"].includes(this.config!.difficulty)
        ) {
          fx.lineStyle(1, color, 0.85).lineBetween(
            a.x,
            a.y,
            a.x + Math.cos(angle) * 13 - Math.sin(angle) * 13,
            a.y + Math.sin(angle) * 6.5 + Math.cos(angle) * 6.5,
          );
        } else {
          fx.fillStyle(color, 0.23).fillPoints(rays, true);
          fx.lineStyle(0.7, color, 0.65).strokePoints(rays, true);
        }
        if (o.suspicion > 0)
          sign
            .fillStyle(color)
            .fillRect(a.x - 9, a.y - 43, (18 * o.suspicion) / 100, 2);
      }
    }
    // Keep a reminder visible on the actual chore while the objective is active.
    if (!this.house && v?.objective.startsWith("Amma's reminder")) {
      const target = iso(
        items.includes("lunchbox")
          ? grid.objects.sink!
          : grid.objects.lunchbox!,
      );
      sign
        .lineStyle(1.5, 0xffef91, 0.8)
        .strokeEllipse(target.x, target.y, 32 + 4 * Math.sin(t * 6), 16);
    }
    fx.lineStyle(1, 0xfff6ad).strokeEllipse(q.x, q.y, 22, 10);
    actor("student", this.player, this.direction, this.gait !== "idle");
    if (this.house && v?.run) {
      this.people.get("student")!.setAlpha(v.run.hidden ? 0.28 : 1);
      const s = nearestTarget(this.house, v.run.player, this.targets);
      this.tag
        .setVisible(!!s && v.phase === "playing")
        .setText(
          s?.kind === "travel"
            ? s.label.split(" · ")[0].toUpperCase()
            : s?.kind === "actor"
              ? s.label.toUpperCase()
              : (s?.kind.toUpperCase() ?? ""),
        )
        .setPosition(q.x, q.y - 51);
      return;
    }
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
          (id === "gate" ? 43 : id === "sink" || id === "mixer" ? 32 : 16) +
          Math.sin(t * 4) * 2;
      sign
        .fillStyle(0x53203c)
        .fillTriangle(x - 4, y - 4, x + 4, y - 4, x, y + 2)
        .fillStyle(0xffe678)
        .fillTriangle(x - 3, y - 4, x + 3, y - 4, x, y);
    }
    const target = v && v.phase === "playing" && nearest(this.player, v);
    this.tag
      .setVisible(!!target)
      .setText(target ? target.toUpperCase() : "")
      .setPosition(q.x, q.y - 51);
  }
}
