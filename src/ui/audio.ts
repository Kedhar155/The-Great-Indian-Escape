/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE
 * Web Audio API Adaptive Score, Household Ambience & Foley Engine (P3)
 *
 * - 100% offline-capable (loads local /audio/*.wav buffers + procedural Web Audio synthesis fallback).
 * - Multi-layer adaptive suspicion score (Ambience + Calm Mohanam pluck + Suspense pulse + Critical heartbeat).
 * - Intentional comedic silence ducking.
 * - Strict deduplication per (runId, alertId) to prevent stacking across ticks or retries.
 * - Autoplay-safe user-gesture activation, focus-loss handling, local preference persistence, clean disposal.
 */

import { SuspicionBand } from './contract';

export type UISoundId =
  | 'nav'
  | 'confirm'
  | 'back'
  | 'pause'
  | 'choice'
  | 'inventory'
  | 'phone'
  | 'notify'
  | 'tick';

export interface AudioPreferences {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

const STORAGE_KEY = 'pd_audio_prefs_v1';

const DEFAULT_PREFS: AudioPreferences = {
  masterVolume: 0.85,
  musicVolume: 0.72,
  sfxVolume: 0.88,
  muted: false,
};

const WAV_MANIFEST: Readonly<Record<string, string>> = {
  nav: '/audio/ui-nav.wav',
  confirm: '/audio/ui-confirm.wav',
  back: '/audio/ui-back.wav',
  pause: '/audio/ui-pause.wav',
  choice: '/audio/ui-choice.wav',
  inventory: '/audio/ui-inventory.wav',
  phone: '/audio/sfx-phone.wav',
  notify: '/audio/sfx-notify.wav',
  step: '/audio/sfx-step.wav',
  clatter: '/audio/sfx-clatter.wav',
  spotted: '/audio/sfx-spotted.wav',
  deal: '/audio/sfx-deal.wav',
  betrayal: '/audio/sfx-betrayal.wav',
  permission: '/audio/sfx-permission.wav',
  win: '/audio/sfx-win.wav',
  loss: '/audio/sfx-loss.wav',
  travel: '/audio/sfx-travel.wav',
  report: '/audio/sfx-report.wav',
  bark: '/audio/sfx-bark.wav',
  ring: '/audio/sfx-ring.wav',
  search: '/audio/sfx-search.wav',
  ambience: '/audio/ambience-house.wav',
};

const HIGH_PRIORITY_CUES = new Set([
  'bark',
  'ring',
  'clatter',
  'report',
  'search',
  'spotted',
  'betrayal',
  'win',
  'loss',
]);

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0.8;
  return Math.max(0, Math.min(1, v));
}

function loadStoredPrefs(): AudioPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_PREFS };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    return {
      masterVolume: clamp01(parsed.masterVolume ?? DEFAULT_PREFS.masterVolume),
      musicVolume: clamp01(parsed.musicVolume ?? DEFAULT_PREFS.musicVolume),
      sfxVolume: clamp01(parsed.sfxVolume ?? DEFAULT_PREFS.sfxVolume),
      muted: Boolean(parsed.muted ?? DEFAULT_PREFS.muted),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function saveStoredPrefs(prefs: AudioPreferences): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

export class GameAudioManager {
  private prefs: AudioPreferences;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private silenceDuckGain: GainNode | null = null;

  // Continuous layer gains
  private ambienceGain: GainNode | null = null;
  private calmLayerGain: GainNode | null = null;
  private suspenseLayerGain: GainNode | null = null;
  private criticalLayerGain: GainNode | null = null;

  private ambienceSource: AudioBufferSourceNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private pulseTimer: ReturnType<typeof setInterval> | null = null;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private pulseStep = 0;

  private buffers = new Map<string, AudioBuffer>();
  private loadingStarted = false;
  private unlocked = false;
  private paused = false;
  private focusLost = false;
  private disposed = false;

  private currentBand: SuspicionBand = 'relaxed';
  private currentSuspicion = 0;
  private inMenu = true;

  // Deduplication: runId -> Set of processed alert IDs
  private playedAlertsByRun = new Map<string, Set<number>>();
  private activeOneShots = new Set<AudioScheduledSourceNode>();
  private suppressFootstepsUntil = 0;

  private readonly handleGesture: () => void;
  private readonly handleVisibility: () => void;
  private readonly handleBlur: () => void;
  private readonly handleFocus: () => void;

  constructor() {
    this.prefs = loadStoredPrefs();

    this.handleGesture = () => {
      this.unlock();
    };
    this.handleVisibility = () => {
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        this.onFocusLost();
      } else {
        this.onFocusRegained();
      }
    };
    this.handleBlur = () => this.onFocusLost();
    this.handleFocus = () => this.onFocusRegained();

    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.handleGesture, { passive: true });
      window.addEventListener('keydown', this.handleGesture, { passive: true });
      window.addEventListener('blur', this.handleBlur);
      window.addEventListener('focus', this.handleFocus);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibility);
    }
  }

  public getPreferences(): Readonly<AudioPreferences> {
    return { ...this.prefs };
  }

  public isMuted(): boolean {
    return this.prefs.muted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.prefs.muted);
    return this.prefs.muted;
  }

  public setMuted(muted: boolean): void {
    this.prefs.muted = Boolean(muted);
    saveStoredPrefs(this.prefs);
    this.applyBusVolumes();
  }

  public setMasterVolume(v: number): void {
    this.prefs.masterVolume = clamp01(v);
    saveStoredPrefs(this.prefs);
    this.applyBusVolumes();
  }

  public setMusicVolume(v: number): void {
    this.prefs.musicVolume = clamp01(v);
    saveStoredPrefs(this.prefs);
    this.applyBusVolumes();
  }

  public setSfxVolume(v: number): void {
    this.prefs.sfxVolume = clamp01(v);
    saveStoredPrefs(this.prefs);
    this.applyBusVolumes();
  }

  /**
   * Unlocks Web Audio on first user gesture safely. Repeated calls are idempotent.
   */
  public unlock(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
        this.setupGraph(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }

    if (this.ctx.state === 'suspended' && !this.focusLost) {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;

    if (!this.loadingStarted) {
      this.loadingStarted = true;
      this.preloadBuffers().catch(() => {});
    }
  }

  private setupGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.silenceDuckGain = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();

    this.ambienceGain = ctx.createGain();
    this.calmLayerGain = ctx.createGain();
    this.suspenseLayerGain = ctx.createGain();
    this.criticalLayerGain = ctx.createGain();

    this.silenceDuckGain.gain.value = 1;
    this.ambienceGain.gain.value = 0.34;
    this.calmLayerGain.gain.value = 0.25;
    this.suspenseLayerGain.gain.value = 0.0;
    this.criticalLayerGain.gain.value = 0.0;

    this.ambienceGain.connect(this.silenceDuckGain);
    this.calmLayerGain.connect(this.silenceDuckGain);
    this.suspenseLayerGain.connect(this.silenceDuckGain);
    this.criticalLayerGain.connect(this.silenceDuckGain);

    this.silenceDuckGain.connect(this.musicBus);
    this.musicBus.connect(this.masterGain);
    this.sfxBus.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.applyBusVolumes();
    this.startContinuousBed(ctx);
  }

  private startContinuousBed(ctx: AudioContext): void {
    if (!this.suspenseLayerGain || !this.ambienceGain) return;

    // Warm low tanpura/cello fifth drone under suspense layer (D2 = 73.42Hz, A2 = 110Hz)
    try {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;

      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.value = 73.42;
      oscB.frequency.value = 110.0;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.16;

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(subGain);
      subGain.connect(this.suspenseLayerGain);

      oscA.start();
      oscB.start();
      this.droneOscA = oscA;
      this.droneOscB = oscB;
    } catch {
      // Safe fallback in mocked Web Audio environments
    }

    // Periodic musical motif scheduler (260ms eighth-note grid ~ 115 BPM)
    if (!this.pulseTimer) {
      this.pulseTimer = setInterval(() => {
        this.tickAdaptiveScore();
      }, 270);
    }
  }

  private async preloadBuffers(): Promise<void> {
    if (!this.ctx || typeof fetch !== 'function') return;
    const entries = Object.entries(WAV_MANIFEST);
    await Promise.allSettled(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok || !this.ctx || this.disposed) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx || this.disposed) return;
          const decoded = await this.ctx.decodeAudioData(arr.slice(0));
          this.buffers.set(key, decoded);
          if (key === 'ambience') {
            this.startAmbienceLoop(decoded);
          }
        } catch {
          // Offline / synthetic fallback handles missing files silently
        }
      })
    );
  }

  private startAmbienceLoop(buffer: AudioBuffer): void {
    if (!this.ctx || !this.ambienceGain || this.ambienceSource || this.disposed) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(this.ambienceGain);
      src.start();
      this.ambienceSource = src;
    } catch {
      // Ignore if context closed
    }
  }

  private applyBusVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicBus || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.prefs.muted || this.focusLost ? 0 : this.prefs.masterVolume;
    const targetMusic = this.paused ? this.prefs.musicVolume * 0.28 : this.prefs.musicVolume;
    const targetSfx = this.prefs.sfxVolume;

    this.rampGain(this.masterGain.gain, targetMaster, now, 0.04);
    this.rampGain(this.musicBus.gain, targetMusic, now, 0.08);
    this.rampGain(this.sfxBus.gain, targetSfx, now, 0.04);
  }

  private rampGain(param: AudioParam, target: number, now: number, timeConstant: number): void {
    try {
      if (typeof param.setTargetAtTime === 'function') {
        param.setTargetAtTime(target, now, timeConstant);
      } else {
        param.value = target;
      }
    } catch {
      param.value = target;
    }
  }

  /**
   * Crossfades musical layers continuously according to suspicion band & value without restarting.
   */
  public updateGameIntensity(
    inMenu: boolean,
    suspicion: number,
    band: SuspicionBand,
    isTerminalResult: boolean
  ): void {
    this.inMenu = inMenu;
    this.currentSuspicion = Math.max(0, Math.min(100, suspicion));
    this.currentBand = band;

    if (!this.ctx || !this.ambienceGain || !this.calmLayerGain || !this.suspenseLayerGain || !this.criticalLayerGain) {
      return;
    }

    const now = this.ctx.currentTime;
    if (isTerminalResult) {
      this.rampGain(this.ambienceGain.gain, 0.14, now, 0.25);
      this.rampGain(this.calmLayerGain.gain, 0.0, now, 0.18);
      this.rampGain(this.suspenseLayerGain.gain, 0.0, now, 0.15);
      this.rampGain(this.criticalLayerGain.gain, 0.0, now, 0.12);
      return;
    }

    if (inMenu) {
      this.rampGain(this.ambienceGain.gain, 0.36, now, 0.3);
      this.rampGain(this.calmLayerGain.gain, 0.22, now, 0.3);
      this.rampGain(this.suspenseLayerGain.gain, 0.0, now, 0.25);
      this.rampGain(this.criticalLayerGain.gain, 0.0, now, 0.2);
      return;
    }

    const s = this.currentSuspicion;
    const calmTarget = s < 45 ? 0.26 * (1 - s / 55) : 0.02;
    const suspenseTarget = s <= 18 ? 0.0 : Math.min(0.34, ((s - 18) / 62) * 0.34);
    const criticalTarget = s <= 58 ? 0.0 : Math.min(0.4, ((s - 58) / 38) * 0.4);
    const ambTarget = band === 'critical' ? 0.18 : 0.32;

    this.rampGain(this.ambienceGain.gain, ambTarget, now, 0.25);
    this.rampGain(this.calmLayerGain.gain, Math.max(0, calmTarget), now, 0.35);
    this.rampGain(this.suspenseLayerGain.gain, suspenseTarget, now, 0.3);
    this.rampGain(this.criticalLayerGain.gain, criticalTarget, now, 0.22);
  }

  /**
   * Intentional comedic silence: briefly drops musical & ambient beds for dramatic timing.
   */
  public triggerComedicSilence(durationMs: number): void {
    if (!this.ctx || !this.silenceDuckGain || this.disposed) return;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    const now = this.ctx.currentTime;
    this.rampGain(this.silenceDuckGain.gain, 0.02, now, 0.025);

    this.silenceTimer = setTimeout(() => {
      this.silenceTimer = null;
      if (!this.ctx || !this.silenceDuckGain || this.disposed) return;
      this.rampGain(this.silenceDuckGain.gain, 1.0, this.ctx.currentTime, 0.22);
    }, Math.max(80, durationMs));
  }

  private tickAdaptiveScore(): void {
    if (
      this.disposed ||
      !this.unlocked ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.paused ||
      this.focusLost ||
      this.prefs.muted
    ) {
      return;
    }

    const step = this.pulseStep++;
    const now = this.ctx.currentTime;

    // 1. Calm layer: sparse Carnatic Mohanam plucked notes (D4, E4, F#4, A4, B4, D5)
    if (this.calmLayerGain && this.calmLayerGain.gain.value > 0.04 && step % 6 === 0) {
      const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33];
      const note = scale[(step / 6) % scale.length];
      this.synthNote(note, 0.42, 'sine', 0.14, this.calmLayerGain, now);
    }

    // 2. Suspense layer: muted tactical tabla/wood pulse
    if (this.suspenseLayerGain && this.suspenseLayerGain.gain.value > 0.04 && !this.inMenu) {
      if (step % 2 === 0) {
        const accent = step % 8 === 0 ? 146.83 : 110.0;
        this.synthPercPulse(accent, step % 8 === 0 ? 0.22 : 0.12, this.suspenseLayerGain, now);
      }
    }

    // 3. Critical layer: low controlled heartbeat lub-dub + high tension harmonic
    if (this.criticalLayerGain && this.criticalLayerGain.gain.value > 0.05 && !this.inMenu) {
      if (step % 4 === 0) {
        this.synthPercPulse(62, 0.34, this.criticalLayerGain, now);
        this.synthPercPulse(55, 0.24, this.criticalLayerGain, now + 0.16);
      }
      if (step % 8 === 4) {
        this.synthNote(311.13, 0.35, 'triangle', 0.1, this.criticalLayerGain, now);
      }
    }
  }

  private synthNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    dest: AudioNode,
    startTime: number
  ): void {
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(dest);
      this.activeOneShots.add(osc);
      osc.onended = () => { this.activeOneShots.delete(osc); osc.disconnect(); gain.disconnect(); };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // Safe no-op
    }
  }

  private synthPercPulse(freq: number, peakGain: number, dest: AudioNode, startTime: number): void {
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.25, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(32, freq * 0.65), startTime + 0.11);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.13);

      osc.connect(gain);
      gain.connect(dest);
      this.activeOneShots.add(osc);
      osc.onended = () => { this.activeOneShots.delete(osc); osc.disconnect(); gain.disconnect(); };
      osc.start(startTime);
      osc.stop(startTime + 0.15);
    } catch {
      // Safe no-op
    }
  }

  /**
   * Plays a tactile UI sound immediately if unlocked and unmuted.
   */
  public playUI(id: UISoundId): void {
    if (this.disposed || this.prefs.muted || this.focusLost) return;
    if (!this.unlocked) return;

    if (id === 'tick') {
      if (this.ctx && this.sfxBus) {
        this.synthNote(880, 0.045, 'sine', 0.08, this.sfxBus, this.ctx.currentTime);
      }
      return;
    }

    if (this.playDecodedBuffer(id, 0.65)) return;
    this.playProceduralFallback(id);
  }

  /**
   * Deduplicated gameplay alert cue playback keyed by (runId, alertId).
   * Returns true iff this (runId, alertId) had NOT been processed before.
   */
  public processAlertCue(runId: string, alertId: number, cue: string): boolean {
    let runSet = this.playedAlertsByRun.get(runId);
    if (!runSet) {
      runSet = new Set<number>();
      // Cap history map size across dozens of retries to prevent leaks
      if (this.playedAlertsByRun.size > 24) {
        const oldest = this.playedAlertsByRun.keys().next().value;
        if (oldest !== undefined) this.playedAlertsByRun.delete(oldest);
      }
      this.playedAlertsByRun.set(runId, runSet);
    }

    if (runSet.has(alertId)) {
      return false;
    }
    runSet.add(alertId);

    this.triggerGameplayCueAudio(cue);
    return true;
  }

  public hasProcessedAlert(runId: string, alertId: number): boolean {
    return this.playedAlertsByRun.get(runId)?.has(alertId) ?? false;
  }

  public triggerGameplayCueAudio(cue: string): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (HIGH_PRIORITY_CUES.has(cue)) {
      this.suppressFootstepsUntil = nowMs + 480;
    } else if (cue === 'step' && nowMs < this.suppressFootstepsUntil) {
      return;
    }

    if (this.disposed || this.prefs.muted || this.focusLost || !this.unlocked) return;

    // Dramatic silence framing for signature moments
    if (cue === 'clatter') {
      this.triggerComedicSilence(380);
    } else if (cue === 'betrayal') {
      this.triggerComedicSilence(520);
    } else if (cue === 'loss') {
      this.triggerComedicSilence(600);
    }

    const known = Object.prototype.hasOwnProperty.call(WAV_MANIFEST, cue);
    const key = known ? cue : 'notify';
    const gain =
      cue === 'step'
        ? 0.32
        : cue === 'clatter' || cue === 'bark' || cue === 'ring'
          ? 0.9
          : 0.78;

    if (this.playDecodedBuffer(key, gain)) return;
    this.playProceduralFallback(key);
  }

  private playDecodedBuffer(key: string, gainScale: number): boolean {
    if (!this.ctx || !this.sfxBus) return false;
    const buf = this.buffers.get(key);
    if (!buf) return false;

    try {
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = buf;
      gain.gain.value = gainScale;
      src.connect(gain);
      gain.connect(this.sfxBus);

      this.activeOneShots.add(src);
      src.onended = () => {
        this.activeOneShots.delete(src);
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  private playProceduralFallback(key: string): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const bus = this.sfxBus;

    switch (key) {
      case 'nav':
        this.synthNote(980, 0.05, 'sine', 0.12, bus, now);
        break;
      case 'confirm':
      case 'choice':
        this.synthPercPulse(210, 0.2, bus, now);
        this.synthNote(880, 0.09, 'triangle', 0.14, bus, now + 0.02);
        break;
      case 'back':
      case 'pause':
        this.synthNote(293.66, 0.11, 'triangle', 0.16, bus, now);
        break;
      case 'phone':
        this.synthNote(148, 0.16, 'sawtooth', 0.12, bus, now);
        this.synthNote(148, 0.16, 'sawtooth', 0.12, bus, now + 0.23);
        break;
      case 'clatter':
        // Multi-bounce metallic fallback harmonics
        [0.01, 0.22, 0.43, 0.59, 0.72].forEach((offset, idx) => {
          const amp = 0.24 * Math.pow(0.72, idx);
          this.synthNote(784 * (1 + idx * 0.02), 0.35, 'triangle', amp, bus, now + offset);
          this.synthNote(1362 * (1 + idx * 0.025), 0.28, 'sine', amp * 0.8, bus, now + offset);
          this.synthNote(2218, 0.2, 'sine', amp * 0.5, bus, now + offset);
        });
        break;
      case 'betrayal':
        this.synthPercPulse(125, 0.35, bus, now);
        this.synthNote(369.99, 0.45, 'sawtooth', 0.14, bus, now + 0.05);
        this.synthNote(349.23, 0.45, 'sawtooth', 0.14, bus, now + 0.05);
        break;
      case 'deal':
        this.synthNote(1318.5, 0.14, 'sine', 0.16, bus, now + 0.02);
        this.synthNote(1760.0, 0.22, 'sine', 0.18, bus, now + 0.1);
        break;
      case 'permission':
        [293.66, 369.99, 440, 587.33].forEach((f, i) =>
          this.synthNote(f, 0.55, 'sine', 0.15, bus, now + i * 0.08)
        );
        break;
      case 'spotted':
        this.synthPercPulse(165, 0.32, bus, now);
        this.synthNote(311.13, 0.38, 'sawtooth', 0.15, bus, now);
        this.synthNote(415.3, 0.38, 'sawtooth', 0.13, bus, now);
        break;
      case 'win':
        [293.66, 440, 493.88, 587.33].forEach((f, i) =>
          this.synthNote(f, 0.5, 'triangle', 0.18, bus, now + i * 0.11)
        );
        break;
      case 'loss':
        [220, 174.61, 155.56, 146.83].forEach((f, i) =>
          this.synthNote(f, 0.45, 'triangle', 0.18, bus, now + i * 0.2)
        );
        break;
      case 'step':
        this.synthPercPulse(135, 0.12, bus, now);
        break;
      case 'travel':
        this.synthPercPulse(160, 0.18, bus, now);
        this.synthPercPulse(145, 0.16, bus, now + 0.09);
        this.synthPercPulse(130, 0.14, bus, now + 0.18);
        break;
      case 'bark':
        this.synthNote(340, 0.14, 'sawtooth', 0.22, bus, now);
        this.synthNote(300, 0.15, 'sawtooth', 0.2, bus, now + 0.2);
        break;
      case 'ring':
        this.synthNote(659.25, 0.24, 'sine', 0.22, bus, now);
        this.synthNote(523.25, 0.32, 'sine', 0.22, bus, now + 0.22);
        break;
      case 'report':
        this.synthNote(587.33, 0.1, 'triangle', 0.18, bus, now);
        this.synthNote(783.99, 0.12, 'triangle', 0.18, bus, now + 0.09);
        this.synthNote(880.0, 0.16, 'triangle', 0.2, bus, now + 0.18);
        break;
      case 'search':
        this.synthNote(165, 0.32, 'triangle', 0.2, bus, now);
        this.synthNote(311.13, 0.28, 'sine', 0.14, bus, now + 0.04);
        break;
      default:
        this.synthNote(740, 0.08, 'sine', 0.1, bus, now);
        break;
    }
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.applyBusVolumes();
  }

  /**
   * Stops active one-shot SFX on retry / new run so stings never stack across attempts.
   */
  public resetTransientAudio(): void {
    this.suppressFootstepsUntil = 0;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.ctx && this.silenceDuckGain) {
      this.rampGain(this.silenceDuckGain.gain, 1.0, this.ctx.currentTime, 0.05);
    }
    for (const src of this.activeOneShots) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.activeOneShots.clear();
  }

  private onFocusLost(): void {
    this.focusLost = true;
    this.applyBusVolumes();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  private onFocusRegained(): void {
    this.focusLost = false;
    if (this.ctx && this.unlocked && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.applyBusVolumes();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.handleGesture);
      window.removeEventListener('keydown', this.handleGesture);
      window.removeEventListener('blur', this.handleBlur);
      window.removeEventListener('focus', this.handleFocus);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }

    if (this.pulseTimer) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    this.resetTransientAudio();

    try {
      this.ambienceSource?.stop();
      this.ambienceSource?.disconnect();
    } catch {}
    try {
      this.droneOscA?.stop();
      this.droneOscA?.disconnect();
      this.droneOscB?.stop();
      this.droneOscB?.disconnect();
    } catch {}

    this.ambienceSource = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.buffers.clear();
    this.playedAlertsByRun.clear();

    if (this.ctx) {
      const c = this.ctx;
      this.ctx = null;
      c.close().catch(() => {});
    }
  }
}
