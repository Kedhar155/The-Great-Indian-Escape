// Run from the repository root with: node tests/sim/benchmark.mjs
import assert from "node:assert/strict";
import os from "node:os";
import { performance } from "node:perf_hooks";
import { build } from "esbuild";

const { outputFiles } = await build({
  stdin: {
    contents: `
      export { createSim } from "./src/sim/index.ts";
      export { balance, weekend } from "./src/shared/config.ts";
      export { grid } from "./src/world/grid.ts";
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
});
const { createSim, balance, weekend, grid } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);

const frames = [];
let player = grid.spawn;
function frame(dt = balance.tick, gait = "idle", actions = []) {
  frames.push({ player, dt, gait, actions });
}
function walk(...waypoints) {
  for (const to of waypoints) {
    const from = player;
    const count = Math.ceil(
      Math.hypot(to.x - from.x, to.y - from.y) /
        (balance.speed.walk * balance.tick),
    );
    for (let i = 1; i <= count; i++) {
      player = {
        x: from.x + ((to.x - from.x) * i) / count,
        y: from.y + ((to.y - from.y) * i) / count,
      };
      frame(balance.tick, "walk");
    }
  }
}
walk({ x: 11, y: 3 });
frame(0, "idle", [{ type: "interact", target: "sibling" }]);
frame(0, "idle", [{ type: "choice", id: "hire" }]);
for (let time = 0; time < 150; time++) frame();
walk(
  { x: 11, y: 4 },
  { x: 16, y: 4 },
  { x: 16, y: 5 },
  { x: 20, y: 5 },
  { x: 20, y: 13 },
  { x: 21, y: 13 },
);
frame(0, "idle", [{ type: "interact", target: "gate" }]);

const warmups = 10;
const runs = 100;
const samples = [];
const actorCounts = new Set();
let started;
for (let run = -warmups; run < runs; run++) {
  if (run === 0) started = performance.now();
  const sim = createSim(
    { ...weekend, runId: `benchmark-${run}`, demo: true },
    grid,
  );
  let view;
  for (const input of frames) {
    const before = performance.now();
    view = sim.step(input);
    const duration = performance.now() - before;
    if (run >= 0) {
      samples.push(duration);
      actorCounts.add(view.actors.length);
    }
  }
  assert.match(view.ending, /^The (Ghost|Great Escape)$/);
  sim.dispose();
}
const wallMs = performance.now() - started;
const sum = samples.reduce((total, step) => total + step, 0);
samples.sort((a, b) => a - b);
const percentile = (p) => samples[Math.ceil(samples.length * p) - 1];
console.log(
  JSON.stringify(
    {
      node: process.version,
      platform: `${os.platform()} ${os.release()} ${os.arch()}`,
      cpu: os.cpus()[0].model,
      warmups,
      runs,
      framesPerRun: frames.length,
      measuredSteps: samples.length,
      actorCounts: [...actorCounts].sort(),
      totalStepMs: +sum.toFixed(3),
      totalWallMs: +wallMs.toFixed(3),
      meanStepMs: +(sum / samples.length).toFixed(5),
      p95StepMs: +percentile(0.95).toFixed(5),
      p99StepMs: +percentile(0.99).toFixed(5),
    },
    null,
    2,
  ),
);
