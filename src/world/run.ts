import type { Config } from "../shared/v2";

export function nextRun<T extends Config>(
  config: T,
  command: "start" | "retry" | "new",
): T {
  // randomUUID is unavailable on non-secure LAN preview origins.
  const runId =
    crypto.randomUUID?.() ??
    crypto.getRandomValues(new Uint32Array(4)).join("-");
  const seed =
    command === "new"
      ? (config.seed + 1 + Math.floor(Math.random() * 2147483646)) >>> 0
      : config.seed;
  return { ...config, runId, seed };
}
