/**
 * Deterministic Mulberry32 PRNG with independent named streams per seed
 * (placement, routines, events). Zero wall-clock or Math.random usage.
 */

export interface RngStream {
  next(): number; // [0, 1)
  int(minInclusive: number, maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
  chance(prob: number): boolean;
}

function hashSeed(baseSeed: number, salt: string): number {
  let h = (baseSeed >>> 0) ^ 0x9e3779b9;
  for (let i = 0; i < salt.length; i++) {
    h = Math.imul(h ^ salt.charCodeAt(i), 0x85ebca6b);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export function createStream(seed: number, salt: string): RngStream {
  let state = hashSeed(seed, salt) || 0x12345678;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(minInclusive: number, maxExclusive: number) {
      if (maxExclusive <= minInclusive) return minInclusive;
      return minInclusive + Math.floor(next() * (maxExclusive - minInclusive));
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(next() * items.length) % items.length];
    },
    chance(prob: number) {
      return next() < prob;
    },
  };
}

export interface SeededStreams {
  readonly placement: RngStream;
  readonly routines: RngStream;
  readonly events: RngStream;
}

export function createSeededStreams(seed: number): SeededStreams {
  return {
    placement: createStream(seed, "placement"),
    routines: createStream(seed, "routines"),
    events: createStream(seed, "events"),
  };
}
