import Phaser from "phaser";
import { Apartment } from "./world/Apartment";
new Phaser.Game({
  type: Phaser.CANVAS,
  parent: "world",
  backgroundColor: "#271b36",
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.RESIZE },
  scene: Apartment,
  input: { keyboard: false },
  banner: false,
});
