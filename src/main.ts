import { createSim } from "./sim";
import Phaser from "phaser";
import { Apartment } from "./world/Apartment";
async function boot() {
  const scene = new Apartment(createSim);
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "world",
    backgroundColor: "#0b0a0e",
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE },
    scene,
    input: { keyboard: false },
    banner: false,
  });
}
void boot();
