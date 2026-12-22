import Phaser from "phaser";
import { iso } from "./art";
import { floor } from "./house";
import { surface, propArt } from "./houseArt";
import type { Area, House, CampaignView, Site } from "../shared/v2";
import type { Point } from "../shared/types";
type Image = Phaser.GameObjects.Image;
export class HouseLayer {
  area?: Area;
  private objects: (Image | Phaser.GameObjects.Text)[] = [];
  private props: { sprite: Image; name: string }[] = [];
  private pickups = new Map<string, Image>();
  private night = false;
  constructor(private scene: Phaser.Scene) {}
  clear() {
    this.objects.forEach((o) => o.destroy());
    this.objects = [];
    this.props = [];
    this.pickups.clear();
    this.area = undefined;
  }
  private image(pos: Point, name: string, animated = false) {
    const q = iso(pos),
      s = this.scene;
    const base = name;
    if (this.night) name = "night-" + name;
    const paint = (frame: number) => {
      const canvas = propArt(base, frame);
      if (this.night) {
        const ctx = canvas.getContext("2d")!;
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = "#13184477";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return canvas;
    };
    if (!s.textures.exists(name)) s.textures.addCanvas(name, paint(0));
    if (animated && !s.textures.exists(name + "Alt"))
      s.textures.addCanvas(name + "Alt", paint(1));
    const sprite = s.add
      .image(q.x, q.y, name)
      .setOrigin(0.5, 112 / 144)
      .setDepth(q.y + 1);
    this.objects.push(sprite);
    return sprite;
  }
  show(h: House, area: Area, night: boolean) {
    if (this.area === area && night === this.night) return false;
    this.clear();
    this.area = area;
    this.night = night;
    const s = this.scene,
      id = area + night;
    if (!s.textures.exists(id))
      s.textures.addCanvas(id, surface(area, h, night));
    this.objects.push(s.add.image(-480, -120, id).setOrigin(0).setDepth(-100));
    const { props, rooms } = floor(area);
    for (const o of props) {
      const sprite = this.image(
        o,
        o.name,
        ["line", "washer", "shrine", "tv"].includes(o.name),
      );
      if (o.name === "gate") sprite.setFlipX(true);
      this.props.push({ sprite, name: o.name });
    }
    for (const [name, x, y, X] of rooms) {
      const q = iso({ x: (x + X) / 2, y });
      this.objects.push(
        s.add
          .text(q.x, q.y - 23, name, {
            fontFamily: "monospace",
            fontSize: "9px",
            fontStyle: "bold",
            backgroundColor: "#351932da",
            color: "#ffe59e",
            resolution: 3,
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(612),
      );
    }
    return true;
  }
  draw(
    v: CampaignView,
    list: Site[],
    q: Point,
    time: number,
    sign: Phaser.GameObjects.Graphics,
  ) {
    for (const o of this.objects)
      if (o instanceof Phaser.GameObjects.Text) {
        const c = this.scene.cameras.main,
          x = (o.x - c.scrollX - c.width / 2) * c.zoom + c.width / 2,
          y = (o.y - c.scrollY - c.height / 2) * c.zoom + c.height / 2;
        const w = (o.width * c.zoom) / 2;
        o.setVisible(
          x > w + 4 &&
            x < c.width - w - 4 &&
            y > (c.width < 600 ? 145 : 85) &&
            y < c.height - 65 &&
            !(x - w < 318 && y > c.height - 155) &&
            (Math.abs(o.x - q.x) > o.width / 2 + 12 ||
              o.y < q.y - 66 ||
              o.y > q.y + 10),
        );
      }
    for (const { sprite, name } of this.props) {
      const wide = ["car", "line", "tank"].includes(name);
      const low = [
        "bench",
        "rack",
        "chest",
        "desk",
        "table",
        "bed",
        "cot",
        "sofa",
        "counter",
        "hedge",
      ].includes(name);
      const dx = q.x - sprite.x;
      const overlap =
        dx > (wide ? -60 : low ? -40 : -25) &&
        dx < (wide ? 38 : 18) &&
        sprite.y >= q.y &&
        sprite.y - q.y < (wide ? 84 : low ? 32 : 51);
      sprite.setAlpha(overlap ? 0.42 : 1);
      if (["line", "washer", "shrine", "tv"].includes(name))
        sprite.setTexture(
          (this.night ? "night-" : "") +
            name +
            (Math.floor(time * 2) % 2 ? "Alt" : ""),
        );
    }
    if (this.area === "first" || this.area === "ground") {
      const origin = this.area === "first" ? { x: 4, y: 1 } : { x: 8, y: 8 };
      const a = iso(origin);
      for (let j = 0; j < 22; j++)
        sign
          .fillStyle(0xfff4af, 0.38 + 0.22 * Math.sin(j + time))
          .fillRect(
            a.x + Math.sin(j * 13 + time * 0.45) * 41,
            a.y + ((j * 13 + time * 4) % 60) - 45,
            1,
            1,
          );
    }
    for (const sprite of this.pickups.values()) sprite.setVisible(false);
    for (const site of list) {
      if (site.at.area !== v.run.area || site.kind === "actor") continue;
      const { x, y } = iso(site.at);
      if (
        [
          "lunchbox",
          "slippers",
          "key",
          "wallet",
          "phone",
          "gift",
          "marksheet",
          "invitation",
          "id",
          "keys",
          "biscuits",
          "shoes",
        ].includes(site.kind)
      ) {
        let sprite = this.pickups.get(site.id);
        if (!sprite) {
          sprite = this.image(site.at, site.kind);
          this.pickups.set(site.id, sprite);
        }
        sprite
          .setPosition(x, y)
          .setDepth(y + 1)
          .setVisible(true);
      }
      const travel = site.kind === "travel";
      const top =
        y -
        (site.kind === "gate" ? 55 : travel ? 25 : 32) +
        Math.sin(time * 4) * 1.5;
      if (Math.abs(x - q.x) < 28 && top < q.y && top > q.y - 60) continue;
      sign
        .fillStyle(0x432138)
        .fillTriangle(x - 5, top - 6, x + 5, top - 6, x, top + 1)
        .fillStyle(travel ? 0x6dffdf : 0xffdd65)
        .fillTriangle(x - 3, top - 5, x + 3, top - 5, x, top - 1);
    }
  }
}
