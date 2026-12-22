/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE
 * Shared P1 ↔ P3 Integration Contract & Authoritative Domain Metadata
 *
 * Structurally matches Permission_Denied_Master.md shared contract while
 * accepting readonly View snapshots from P1/P2 without mutation.
 */

export type Point = { readonly x: number; readonly y: number };
export type Level = 'home' | 'weekend' | 'invasion';
export type Difficulty = 'easy' | 'medium' | 'hard';

export type Config = {
  runId: string;
  seed: number;
  level: Level;
  difficulty: Difficulty;
  demo: boolean;
};

export type Target =
  | 'slippers'
  | 'lunchbox'
  | 'sink'
  | 'mixer'
  | 'tumbler'
  | 'gate'
  | 'amma'
  | 'appa'
  | 'sibling'
  | 'chithi';

export type Action =
  | { type: 'interact'; target: Target }
  | { type: 'choice'; id: string };

export type Frame = {
  dt: number;
  player: Point;
  gait: 'idle' | 'walk' | 'run' | 'crouch';
  actions: Action[];
};

export type Grid = {
  spawn: Point;
  objects: Partial<Record<Target, Point>>;
  stepOK: (from: Point, to: Point) => boolean;
  blocked: (a: Point, b: Point, kind: 'sight' | 'sound') => boolean;
  roomAt: (p: Point) => string;
};

export type Actor = {
  readonly id: string;
  readonly pos: Point;
  readonly facingDeg: number;
  readonly state: string;
  readonly suspicion: number;
};

export type ChoiceOption = {
  readonly id: string;
  readonly label: string;
};

export type ViewAlert = {
  readonly id: number;
  readonly text: string;
  readonly cue: string;
  readonly pos?: Point;
  readonly radius?: number;
};

export type View = {
  readonly runId: string;
  readonly phase: 'playing' | 'choice' | 'result';
  readonly left: number;
  readonly cash: number;
  readonly trust: number;
  readonly suspicion: number;
  readonly peak: number;
  readonly permission: boolean;
  readonly items: readonly string[];
  readonly actors: readonly Actor[];
  readonly objective: string;
  readonly prompt: string;
  readonly choices: readonly ChoiceOption[];
  readonly alerts: readonly ViewAlert[];
  readonly ending: string | null;
  readonly tip: string;
};

export type Command =
  | { type: 'start'; config: Config }
  | { type: 'choice'; id: string }
  | { type: 'pause' | 'resume' | 'retry' | 'new' | 'mute' };

export type SendCommand = (command: Command) => void;

export type MountedUI = {
  render(view: View | null, paused: boolean): void;
  dispose(): void;
};

export type RecognizedCueId =
  | 'step'
  | 'clatter'
  | 'spotted'
  | 'deal'
  | 'betrayal'
  | 'permission'
  | 'win'
  | 'loss';

export type RecognizedActorId = 'amma' | 'appa' | 'sibling' | 'chithi';

export type RecognizedItemId =
  | 'college_id'
  | 'biscuits'
  | 'lunchbox'
  | 'slippers'
  | 'washed';

export type SuspicionBand =
  | 'relaxed'
  | 'noticeable'
  | 'investigating'
  | 'high'
  | 'critical'
  | 'terminal';

export interface SuspicionBandMeta {
  readonly id: SuspicionBand;
  readonly label: string;
  readonly sublabel: string;
  readonly icon: string;
  readonly min: number;
}

export const SUSPICION_BANDS: Readonly<Record<SuspicionBand, SuspicionBandMeta>> = {
  relaxed: {
    id: 'relaxed',
    label: 'RELAXED',
    sublabel: 'Household calm',
    icon: '/ui/icons/status-relaxed.svg',
    min: 0,
  },
  noticeable: {
    id: 'noticeable',
    label: 'NOTICEABLE',
    sublabel: 'Questions brewing',
    icon: '/ui/icons/status-noticeable.svg',
    min: 20,
  },
  investigating: {
    id: 'investigating',
    label: 'INVESTIGATING',
    sublabel: 'Checking rooms',
    icon: '/ui/icons/status-investigating.svg',
    min: 40,
  },
  high: {
    id: 'high',
    label: 'HIGH ALERT',
    sublabel: 'Exits watched',
    icon: '/ui/icons/status-high.svg',
    min: 60,
  },
  critical: {
    id: 'critical',
    label: 'CRITICAL',
    sublabel: 'Inquiry imminent',
    icon: '/ui/icons/status-critical.svg',
    min: 80,
  },
  terminal: {
    id: 'terminal',
    label: 'FAMILY MEETING',
    sublabel: 'Escape halted',
    icon: '/ui/icons/status-critical.svg',
    min: 100,
  },
};

/**
 * Computes suspicion band from authoritative View.suspicion with downward hysteresis
 * so visuals and music layers never rapidly chatter near 20 / 40 / 60 / 80 thresholds.
 */
export function resolveSuspicionBand(
  suspicion: number,
  previousBand: SuspicionBand | null,
  hysteresis = 2.5
): SuspicionBand {
  const s = Math.max(0, Math.min(100, Number.isFinite(suspicion) ? suspicion : 0));
  if (s >= 100) return 'terminal';

  const rawBand = (val: number): SuspicionBand => {
    if (val > 80) return 'critical';
    if (val > 60) return 'high';
    if (val > 40) return 'investigating';
    if (val > 20) return 'noticeable';
    return 'relaxed';
  };

  const next = rawBand(s);
  if (!previousBand || previousBand === 'terminal' || next === previousBand) {
    return next;
  }

  const order: SuspicionBand[] = [
    'relaxed',
    'noticeable',
    'investigating',
    'high',
    'critical',
    'terminal',
  ];
  const prevIdx = order.indexOf(previousBand);
  const nextIdx = order.indexOf(next);

  // Immediate escalation when danger rises
  if (nextIdx > prevIdx) {
    return next;
  }

  // Downward transition requires clearing the threshold by hysteresis margin
  const threshold = SUSPICION_BANDS[previousBand].min;
  if (s > threshold - hysteresis) {
    return previousBand;
  }
  return next;
}

export interface ActorProfile {
  readonly id: RecognizedActorId;
  readonly name: string;
  readonly codename: string;
  readonly accentClass: string;
  readonly portraitJpg: string;
  readonly portraitSvg: string;
}

export const ACTOR_PROFILES: Readonly<Record<RecognizedActorId, ActorProfile>> = {
  amma: {
    id: 'amma',
    name: 'Amma',
    codename: 'THE ALL-SEEING ONE',
    accentClass: 'pd-actor--amma',
    portraitJpg: '/ui/portraits/amma.jpg',
    portraitSvg: '/ui/portraits/amma.svg',
  },
  appa: {
    id: 'appa',
    name: 'Appa',
    codename: 'THE GRAND INQUISITOR',
    accentClass: 'pd-actor--appa',
    portraitJpg: '/ui/portraits/appa.jpg',
    portraitSvg: '/ui/portraits/appa.svg',
  },
  sibling: {
    id: 'sibling',
    name: 'Younger Sibling',
    codename: 'THE MERCENARY',
    accentClass: 'pd-actor--sibling',
    portraitJpg: '/ui/portraits/sibling.jpg',
    portraitSvg: '/ui/portraits/sibling.svg',
  },
  chithi: {
    id: 'chithi',
    name: 'Chithi',
    codename: 'THE INTELLIGENCE BUREAU',
    accentClass: 'pd-actor--chithi',
    portraitJpg: '/ui/portraits/chithi.jpg',
    portraitSvg: '/ui/portraits/chithi.svg',
  },
};

export interface ItemMeta {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
  readonly equippable: boolean;
}

export const ITEM_CATALOG: Readonly<Record<RecognizedItemId, ItemMeta>> = {
  college_id: {
    id: 'college_id',
    label: 'College ID',
    shortLabel: 'ID Card',
    icon: '/ui/icons/item-college_id.svg',
    equippable: false,
  },
  biscuits: {
    id: 'biscuits',
    label: 'Biscuits',
    shortLabel: 'Biscuits',
    icon: '/ui/icons/item-biscuits.svg',
    equippable: false,
  },
  lunchbox: {
    id: 'lunchbox',
    label: 'Unwashed Lunchbox',
    shortLabel: 'Lunchbox',
    icon: '/ui/icons/item-lunchbox.svg',
    equippable: false,
  },
  slippers: {
    id: 'slippers',
    label: 'Rubber Slippers (Equipped)',
    shortLabel: 'Slippers',
    icon: '/ui/icons/item-slippers.svg',
    equippable: true,
  },
  washed: {
    id: 'washed',
    label: 'Washed Lunchbox',
    shortLabel: 'Washed',
    icon: '/ui/icons/item-washed.svg',
    equippable: false,
  },
};

export function resolveItemMeta(itemId: string): ItemMeta {
  if (Object.prototype.hasOwnProperty.call(ITEM_CATALOG, itemId)) {
    return ITEM_CATALOG[itemId as RecognizedItemId];
  }
  const clean = itemId.replace(/[_-]+/g, ' ').trim() || 'Item';
  const titled = clean.charAt(0).toUpperCase() + clean.slice(1);
  return {
    id: itemId,
    label: titled,
    shortLabel: titled.slice(0, 10),
    icon: '/ui/icons/item-unknown.svg',
    equippable: false,
  };
}

export const DIFFICULTY_DURATION_SECONDS: Readonly<Record<Difficulty, number>> = {
  easy: 240,
  medium: 180,
  hard: 135,
};

/**
 * Maps remaining real-time seconds into both MM:SS countdown and fictional 5:30 PM – 5:45 PM clock
 * (900 fictional seconds across the run's initial duration).
 */
export function formatDeadlineClocks(leftSeconds: number, totalDurationSeconds: number): {
  countdown: string;
  fictionalClock: string;
  urgency: 'normal' | 'warn' | 'urgent' | 'critical';
} {
  const safeTotal = totalDurationSeconds > 0 ? totalDurationSeconds : 180;
  const clampedLeft = Math.max(0, Number.isFinite(leftSeconds) ? leftSeconds : 0);
  const wholeLeft = Math.ceil(clampedLeft);
  const mins = Math.floor(wholeLeft / 60);
  const secs = wholeLeft % 60;
  const countdown = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const progress = Math.max(0, Math.min(1, 1 - clampedLeft / safeTotal));
  const fictionalElapsedMinutes = Math.min(15, Math.floor((progress * 900) / 60));
  const clockMinute = 30 + fictionalElapsedMinutes;
  const fictionalClock = `5:${String(clockMinute).padStart(2, '0')} PM`;

  let urgency: 'normal' | 'warn' | 'urgent' | 'critical' = 'normal';
  if (clampedLeft <= 20) urgency = 'critical';
  else if (clampedLeft <= 45) urgency = 'urgent';
  else if (clampedLeft <= 75) urgency = 'warn';

  return { countdown, fictionalClock, urgency };
}

export interface EndingTreatment {
  readonly kind: 'victory' | 'prisoner' | 'timeout';
  readonly headline: string;
  readonly badgeTitle: string;
  readonly subtitle: string;
  readonly themeClass: string;
}

export function resolveEndingTreatment(ending: string | null, leftSeconds: number): EndingTreatment {
  const norm = (ending ?? '').trim().toLowerCase();

  if (norm === 'the ghost') {
    return {
      kind: 'victory',
      headline: 'MISSION ACCOMPLISHED',
      badgeTitle: 'THE GHOST',
      subtitle: 'Zero household alert. Nobody even knew you changed out of pyjamas.',
      themeClass: 'pd-result--ghost',
    };
  }
  if (norm === 'the responsible child') {
    return {
      kind: 'victory',
      headline: 'DIPLOMATIC CLEARANCE',
      badgeTitle: 'THE RESPONSIBLE CHILD',
      subtitle: 'Chores completed, return time promised, front door cleared in plain sight.',
      themeClass: 'pd-result--responsible',
    };
  }
  if (norm === 'the great escape') {
    return {
      kind: 'victory',
      headline: 'EXTRACTION COMPLETE',
      badgeTitle: 'THE GREAT ESCAPE',
      subtitle: 'Improvised under domestic pressure and slipped past the apartment gate.',
      themeClass: 'pd-result--escape',
    };
  }
  if (norm === 'too late' || (norm !== 'the prisoner' && leftSeconds <= 0 && !norm)) {
    return {
      kind: 'timeout',
      headline: 'TOO LATE',
      badgeTitle: ending?.trim() ? ending.toUpperCase() : 'TOO LATE',
      subtitle: '5:45 PM passed. The group left the junction without you.',
      themeClass: 'pd-result--timeout',
    };
  }
  if (norm === 'the prisoner') {
    return {
      kind: 'prisoner',
      headline: 'FAMILY MEETING',
      badgeTitle: 'THE PRISONER',
      subtitle: 'Household inquiry convened in the hall. Outing indefinitely suspended.',
      themeClass: 'pd-result--prisoner',
    };
  }

  // Fallback for any future ending label emitted by P2
  const isLoss = norm.includes('prisoner') || norm.includes('late') || norm.includes('fail');
  return {
    kind: isLoss ? 'prisoner' : 'victory',
    headline: isLoss ? 'FAMILY MEETING' : 'EXTRACTION COMPLETE',
    badgeTitle: ending?.trim() ? ending.toUpperCase() : 'RUN COMPLETE',
    subtitle: isLoss
      ? 'Household surveillance intercepted the operation.'
      : 'Cleared the apartment gate before curfew collapse.',
    themeClass: isLoss ? 'pd-result--prisoner' : 'pd-result--escape',
  };
}

/**
 * Overlay clearance metrics & key bindings exposed to P1 so camera framing and
 * input listeners coordinate cleanly with zero conflict.
 */
export const UI_OVERLAY_CLEARANCE = {
  topPx: 76,
  bottomPx: 92,
  leftPx: 260,
  rightPx: 240,
} as const;

export const UI_KEY_OWNERSHIP = {
  p3DialogueKeys: ['1', '2', '3'] as const,
  p1OwnedGameplayKeys: [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftLeft',
    'ShiftRight',
    'KeyC',
    'KeyE',
    'Escape',
    'KeyR',
  ] as const,
} as const;
