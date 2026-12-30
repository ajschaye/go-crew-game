/**
 * How other vehicles behave. `pull` moves aside in good time. `slow` keeps going in its lane, `stuck` does not move, and
 * `change` moves over one lane while it is still far away.
 */
export type Kind = 'pull' | 'slow' | 'stuck' | 'change';
export type Weather = 'day' | 'night' | 'rain';

export type Level = {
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

/** The whole difficulty curve. Change the numbers here, then run the tests: they drive every level. */
export const LEVEL_LIST: Level[] = [
  { stops: 1, tanks: 3, speed: 15.0, rest: 2.5, crowd: 0.35, mix: { pull: 3, slow: 1 }, weather: 'day' },
  { stops: 1, tanks: 4, speed: 15.8, rest: 2.4, crowd: 0.42, mix: { pull: 2, slow: 2 }, weather: 'day' },
  { stops: 1, tanks: 5, speed: 16.6, rest: 2.3, crowd: 0.48, mix: { pull: 2, slow: 2, stuck: 2 }, weather: 'day' },
  { stops: 2, tanks: 4, speed: 17.3, rest: 2.2, crowd: 0.5, mix: { pull: 2, slow: 2, stuck: 2 }, weather: 'day' },
  { stops: 2, tanks: 5, speed: 18.0, rest: 2.1, crowd: 0.52, mix: { pull: 1, slow: 2, stuck: 1, change: 2 }, weather: 'day' },
  { stops: 2, tanks: 6, speed: 18.6, rest: 2.05, crowd: 0.56, mix: { pull: 1, slow: 2, stuck: 2, change: 2 }, weather: 'night' },
  { stops: 2, tanks: 6, speed: 19.3, rest: 1.95, crowd: 0.6, mix: { pull: 1, slow: 2, stuck: 2, change: 2 }, weather: 'rain' },
  { stops: 3, tanks: 6, speed: 20.0, rest: 1.9, crowd: 0.62, mix: { pull: 1, slow: 2, stuck: 2, change: 2 }, weather: 'day' },
  { stops: 3, tanks: 7, speed: 21.3, rest: 1.8, crowd: 0.7, mix: { pull: 1, slow: 3, stuck: 2, change: 3 }, weather: 'rain' },
  { stops: 3, tanks: 8, speed: 22.5, rest: 1.7, crowd: 0.78, mix: { pull: 1, slow: 3, stuck: 3, change: 3 }, weather: 'night' },
];
export const LEVELS = LEVEL_LIST.length;
