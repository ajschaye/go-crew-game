/**
 * How other vehicles behave. `pull` moves aside in good time. `slow` keeps going in its lane, `stuck` does not move, and
 * `change` moves over one lane while it is still far away.
 */
export type Kind = 'pull' | 'slow' | 'stuck' | 'change';
export type Weather = 'day' | 'night' | 'rain' | 'sunset' | 'dawn' | 'dusk';

export type Level = {
  routeOffset?: number;
  airborne?: boolean;
  hard?: boolean;
  stops: number;
  /** Tanks needed before each stop. */
  tanks: number;
  /** Distance a second. */
  speed: number;
  /** Seconds between one row of traffic and the next. */
  rest: number;
  /** The chance that each lane that may be blocked is blocked. */
  crowd: number;
  /** How often each kind turns up, against the others. */
  mix: Partial<Record<Kind, number>>;
  weather: Weather;
};

/** The base of every level, and what the fire truck has in easy mode. Change the numbers here, then run the tests: they drive every level. */
export const LEVEL_LIST: Level[] = [
  { stops: 1, tanks: 3, speed: 15.0, rest: 2.5, crowd: 0.35, mix: { pull: 3, slow: 1 }, weather: 'day' },
  { stops: 1, tanks: 4, speed: 15.8, rest: 2.4, crowd: 0.42, mix: { pull: 2, slow: 2 }, weather: 'day' },
  { stops: 1, tanks: 5, speed: 16.6, rest: 2.3, crowd: 0.48, mix: { pull: 2, slow: 2, stuck: 2 }, weather: 'day' },
  { stops: 2, tanks: 4, speed: 17.3, rest: 2.2, crowd: 0.5, mix: { pull: 2, slow: 2, stuck: 2 }, weather: 'dawn' },
  { stops: 2, tanks: 5, speed: 18.0, rest: 2.1, crowd: 0.52, mix: { pull: 1, slow: 2, stuck: 1, change: 2 }, weather: 'sunset' },
  { stops: 2, tanks: 6, speed: 18.6, rest: 2.05, crowd: 0.56, mix: { pull: 1, slow: 2, stuck: 2, change: 2 }, weather: 'night' },
  { stops: 2, tanks: 6, speed: 19.3, rest: 1.95, crowd: 0.6, mix: { pull: 1, slow: 2, stuck: 2, change: 2 }, weather: 'rain' },
  { stops: 3, tanks: 6, speed: 20.0, rest: 1.9, crowd: 0.62, mix: { pull: 1, slow: 2, stuck: 2, change: 2 }, weather: 'day' },
  { stops: 3, tanks: 7, speed: 21.3, rest: 1.8, crowd: 0.7, mix: { pull: 1, slow: 3, stuck: 2, change: 3 }, weather: 'rain' },
  { stops: 3, tanks: 8, speed: 22.5, rest: 1.7, crowd: 0.78, mix: { pull: 1, slow: 3, stuck: 3, change: 3 }, weather: 'night' },
];
export const LEVELS = LEVEL_LIST.length;

/** Each child has their own. */
export const MODES = ['easy', 'hard'] as const;
export type Mode = (typeof MODES)[number];

/** Traffic that the player meets each second, on average. A third more or less of this feels like a third harder or easier. */
export const traffic = (l: Level): number => (l.crowd * 4) / l.rest;

/** Two thirds of the traffic, a slower pace, and fewer vehicles that stand still or cut across. */
function gentler(l: Level): Level {
  const { stuck, change, ...rest } = l.mix;
  return {
    ...l,
    airborne: true,
    tanks: Math.max(3, l.tanks - 1),
    speed: l.speed * 0.85,
    rest: l.rest * 1.22,
    crowd: l.crowd * 0.8,
    mix: { ...rest, pull: (rest.pull ?? 0) + 1, ...(stuck && { stuck: stuck / 2 }), ...(change && { change: change / 2 }) },
  };
}

/** Twice the traffic, at a quicker pace, and most of it stays in the way. */
function harder(l: Level): Level {
  return {
    ...l,
    tanks: l.tanks + 1,
    speed: l.speed * 1.2,
    rest: l.rest * 0.62,
    crowd: Math.min(0.92, l.crowd * 1.25),
    mix: { pull: 1, slow: 2, ...(l.mix.stuck && { stuck: 2 }), ...(l.mix.change && { change: 3 }) },
  };
}

/** Half as much traffic again, for the airplane, which is the harder of the two to steer. */
function busier(l: Level): Level {
  const { slow = 0, stuck = 0 } = l.mix;
  return {
    ...l,
    airborne: true,
    tanks: l.tanks + 1,
    speed: l.speed * 1.1,
    rest: l.rest * 0.75,
    crowd: Math.min(0.92, l.crowd * 1.125),
    mix: { ...l.mix, slow: slow + 1, ...(stuck && { stuck: stuck + 1 }) },
  };
}

export function levelFor(skin: 'truck' | 'plane', mode: Mode, number: number): Level {
  const base = LEVEL_LIST[number - 1]!;
  if (mode === 'hard') return { ...(skin === 'plane' ? busier(base) : harder(base)), hard: true };
  // On the fifth flight the original pattern could complete the approach without steering.
  return skin === 'plane' ? { ...gentler(base), routeOffset: number === 5 ? 1 : 0 } : base;
}

/** The endless drive for the smallest children. Everybody makes way, and there is no stop to reach. */
export const LITTLE_LEVEL: Level = { stops: 1, tanks: Infinity, speed: 11, rest: 2.6, crowd: 0.3, mix: { pull: 1 }, weather: 'day' };
