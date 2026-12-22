import type { Actor, Grid, Point } from "../shared/types";
import { balance } from "../shared/config";

export const timeTolerance = 1e-9;
const spatialTolerance = 1e-9;

export function distance(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

export function sees(actor: Actor, player: Point, grid: Grid, range: number) {
  const separation = distance(actor.pos, player);
  if (separation > range + spatialTolerance) return false;
  if (separation === 0) return !grid.blocked(actor.pos, player, "sight");

  const bearing = Math.atan2(player.y - actor.pos.y, player.x - actor.pos.x);
  const facing = (actor.facingDeg * Math.PI) / 180;
  const alignment = Math.cos(bearing - facing);
  return (
    alignment + 1e-12 >= Math.SQRT1_2 &&
    !grid.blocked(actor.pos, player, "sight")
  );
}

export type SoundSource = "footstep" | "clatter";
export type SoundEvent = Readonly<{
  id: number;
  pos: Readonly<Point>;
  radius: number;
  source: SoundSource;
  at: number;
}>;

export function hears(actor: Actor, sound: SoundEvent, grid: Grid): boolean {
  const separation = distance(actor.pos, sound.pos);
  return (
    separation <= sound.radius + spatialTolerance &&
    (!grid.blocked(actor.pos, sound.pos, "sound") ||
      separation <= sound.radius * balance.attenuation + spatialTolerance)
  );
}
