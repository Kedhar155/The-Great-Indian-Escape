/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE 2.0
 * Versioned Local Persistence (Progress, Best Times, Unlocks, Preferences)
 *
 * - Validates stored chapter & difficulty IDs strictly against allowlists.
 * - Handles malformed JSON or unavailable storage cleanly in memory.
 * - Counts strictly ONE win per runId; NEVER erases progress on loss.
 * - Zero accounts or network calls.
 */

import {
  CAMPAIGN_CHAPTERS,
  DIFFICULTY_OPTIONS,
  type V2Difficulty,
  type V2Level,
} from "./v2";

export const PROGRESS_STORAGE_KEY = "pd_v2_progress_v1";
const SCHEMA_VERSION = 1;

const VALID_CHAPTERS = new Set<string>(CAMPAIGN_CHAPTERS.map((c) => c.id));
const VALID_DIFFICULTIES = new Set<string>(DIFFICULTY_OPTIONS.map((d) => d.id));

export interface StoredPreferences {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  reducedMotion: boolean;
  selectedChapter: V2Level;
  selectedDifficulty: V2Difficulty;
}

export interface ProgressState {
  version: number;
  completedChapters: V2Level[];
  bestTimes: Record<string, number>; // key: `${chapter}:${difficulty}` -> best elapsed seconds
  recordedWinRunIds: string[];
  prefs: StoredPreferences;
}

const DEFAULT_PREFS: StoredPreferences = {
  masterVolume: 0.85,
  musicVolume: 0.72,
  sfxVolume: 0.88,
  muted: false,
  reducedMotion: false,
  selectedChapter: "weekend",
  selectedDifficulty: "medium",
};

function clamp01(n: unknown, fallback: number): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function defaultState(): ProgressState {
  return {
    version: SCHEMA_VERSION,
    completedChapters: [],
    bestTimes: {},
    recordedWinRunIds: [],
    prefs: { ...DEFAULT_PREFS },
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const probe = "__pd_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function bestTimeKey(chapter: V2Level, difficulty: V2Difficulty): string {
  return `${chapter}:${difficulty}`;
}

export class ProgressStore {
  private state: ProgressState;
  private storage: StorageLike | null;
  private readonly campaignMode: "slice" | "complete";

  constructor(options?: {
    storage?: StorageLike | null;
    campaignMode?: "slice" | "complete";
  }) {
    this.storage =
      options && "storage" in options ? (options.storage ?? null) : getBrowserStorage();
    this.campaignMode = options?.campaignMode ?? "slice";
    this.state = this.load();
  }

  private load(): ProgressState {
    if (!this.storage) return defaultState();
    try {
      const raw = this.storage.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw) as Partial<ProgressState>;
      if (!parsed || typeof parsed !== "object" || parsed.version !== SCHEMA_VERSION) {
        return defaultState();
      }

      const completedChapters = Array.isArray(parsed.completedChapters)
        ? Array.from(
            new Set(
              parsed.completedChapters.filter(
                (id): id is V2Level => typeof id === "string" && VALID_CHAPTERS.has(id),
              ),
            ),
          )
        : [];

      const bestTimes: Record<string, number> = {};
      if (parsed.bestTimes && typeof parsed.bestTimes === "object") {
        for (const [k, v] of Object.entries(parsed.bestTimes)) {
          const [ch, diff] = k.split(":");
          if (
            VALID_CHAPTERS.has(ch) &&
            VALID_DIFFICULTIES.has(diff) &&
            typeof v === "number" &&
            Number.isFinite(v) &&
            v >= 0
          ) {
            bestTimes[k] = Math.round(v * 10) / 10;
          }
        }
      }

      const recordedWinRunIds = Array.isArray(parsed.recordedWinRunIds)
        ? parsed.recordedWinRunIds
            .filter((id): id is string => typeof id === "string" && id.length > 0)
            .slice(-64)
        : [];

      const p = (parsed.prefs ?? {}) as Partial<StoredPreferences>;
      const selectedChapter: V2Level =
        typeof p.selectedChapter === "string" && VALID_CHAPTERS.has(p.selectedChapter)
          ? (p.selectedChapter as V2Level)
          : this.campaignMode === "complete"
            ? "home"
            : "weekend";
      const selectedDifficulty: V2Difficulty =
        typeof p.selectedDifficulty === "string" &&
        VALID_DIFFICULTIES.has(p.selectedDifficulty)
          ? (p.selectedDifficulty as V2Difficulty)
          : "medium";

      return {
        version: SCHEMA_VERSION,
        completedChapters,
        bestTimes,
        recordedWinRunIds,
        prefs: {
          masterVolume: clamp01(p.masterVolume, DEFAULT_PREFS.masterVolume),
          musicVolume: clamp01(p.musicVolume, DEFAULT_PREFS.musicVolume),
          sfxVolume: clamp01(p.sfxVolume, DEFAULT_PREFS.sfxVolume),
          muted: Boolean(p.muted ?? DEFAULT_PREFS.muted),
          reducedMotion: Boolean(p.reducedMotion ?? DEFAULT_PREFS.reducedMotion),
          selectedChapter,
          selectedDifficulty,
        },
      };
    } catch {
      return defaultState();
    }
  }

  private save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Fall back to in-memory persistence silently
    }
  }

  public getState(): Readonly<ProgressState> {
    return {
      ...this.state,
      completedChapters: [...this.state.completedChapters],
      bestTimes: { ...this.state.bestTimes },
      recordedWinRunIds: [...this.state.recordedWinRunIds],
      prefs: { ...this.state.prefs },
    };
  }

  public getPrefs(): Readonly<StoredPreferences> {
    return { ...this.state.prefs };
  }

  public updatePrefs(patch: Partial<StoredPreferences>): void {
    const next = { ...this.state.prefs };
    if (patch.masterVolume !== undefined) {
      next.masterVolume = clamp01(patch.masterVolume, next.masterVolume);
    }
    if (patch.musicVolume !== undefined) {
      next.musicVolume = clamp01(patch.musicVolume, next.musicVolume);
    }
    if (patch.sfxVolume !== undefined) {
      next.sfxVolume = clamp01(patch.sfxVolume, next.sfxVolume);
    }
    if (patch.muted !== undefined) next.muted = Boolean(patch.muted);
    if (patch.reducedMotion !== undefined) next.reducedMotion = Boolean(patch.reducedMotion);
    if (patch.selectedChapter && VALID_CHAPTERS.has(patch.selectedChapter)) {
      next.selectedChapter = patch.selectedChapter;
    }
    if (patch.selectedDifficulty && VALID_DIFFICULTIES.has(patch.selectedDifficulty)) {
      next.selectedDifficulty = patch.selectedDifficulty;
    }
    this.state.prefs = next;
    this.save();
  }

  /**
   * During the slice, Weekend is directly playable.
   * In complete campaign mode, Home Alone-ish is open first, and each win unlocks the next chapter.
   */
  public isChapterUnlocked(chapter: V2Level): boolean {
    if (this.campaignMode === "slice") {
      return chapter === "weekend";
    }
    const idx = CAMPAIGN_CHAPTERS.findIndex((c) => c.id === chapter);
    if (idx <= 0) return idx === 0;
    const prevChapter = CAMPAIGN_CHAPTERS[idx - 1];
    return this.state.completedChapters.includes(prevChapter.id);
  }

  public getUnlockedChapters(): V2Level[] {
    return CAMPAIGN_CHAPTERS.filter((c) => this.isChapterUnlocked(c.id)).map((c) => c.id);
  }

  public getBestTime(chapter: V2Level, difficulty: V2Difficulty): number | null {
    const key = bestTimeKey(chapter, difficulty);
    return Object.prototype.hasOwnProperty.call(this.state.bestTimes, key)
      ? this.state.bestTimes[key]
      : null;
  }

  /**
   * Records a win at most ONCE per runId. Never erases progress on loss.
   * Returns true if this win was newly recorded.
   */
  public recordWin(
    runId: string,
    chapter: V2Level,
    difficulty: V2Difficulty,
    elapsedSeconds: number,
  ): boolean {
    if (!runId || !VALID_CHAPTERS.has(chapter) || !VALID_DIFFICULTIES.has(difficulty)) {
      return false;
    }
    if (this.state.recordedWinRunIds.includes(runId)) {
      return false;
    }

    this.state.recordedWinRunIds = [...this.state.recordedWinRunIds.slice(-63), runId];

    if (!this.state.completedChapters.includes(chapter)) {
      this.state.completedChapters = [...this.state.completedChapters, chapter];
    }

    if (Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0) {
      const rounded = Math.round(elapsedSeconds * 10) / 10;
      const key = bestTimeKey(chapter, difficulty);
      const prev = this.state.bestTimes[key];
      if (prev === undefined || rounded < prev) {
        this.state.bestTimes = { ...this.state.bestTimes, [key]: rounded };
      }
    }

    this.save();
    return true;
  }
}
