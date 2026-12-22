import Phaser from "phaser";
import { Apartment } from "./world/Apartment";
async function boot() {
  const mode = import.meta.env.DEV
    ? new URLSearchParams(location.search).get("world")
    : null;
  const scene = mode
    ? new Apartment(
        (await import("./world/preview")).preview,
        mode === "wedding" || mode === "function" || mode === "midnight"
          ? mode
          : "weekend",
      )
    : new Apartment();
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
