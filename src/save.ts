import { type Stats, readStats, prefs, configure } from './crew.ts';
import { FEEL, type Feel } from './input/tilt.ts';
import { type Mode, MODES } from './levels.ts';
import { LEVELS, SKIN_IDS, type SkinId } from './skins.ts';

export const PICTURES = {
  dog: '🐶',
  cat: '🐱',
  dino: '🦖',
  lion: '🦁',
  star: '⭐',
  rocket: '🚀',
  helmet: '⛑️',
  rainbow: '🌈',
} as const;
export type Picture = keyof typeof PICTURES;

/** How many hits restart a level. 0 means never. */
export const HITS = [1, 3, 0] as const;
export type Hits = (typeof HITS)[number];

/** Counts the finished levels of each game. They are finished in order, so one number is enough. */
export type Done = Record<SkinId, number>;
/** Easy and hard levels are finished separately, so a change of mode never takes anything away. */
export type Player = { stats?: Stats; picture: Picture; mode: Mode; done: Done; doneHard: Done };
export type Settings = { feel: Feel; hits: Hits; timer: boolean; sound: boolean; music: boolean; walk: Walk; seenSetup: boolean };
/** How a child moves the crew member at a stop: by tapping where to go, or by sliding a thumb. */
export type Walk = 'tap' | 'thumb';
export type Save = { players: [Player | null, Player | null]; settings: Settings };

const KEY = 'go-crew.save';
/**
 * Older saves hold defaults that nobody chose, so those are not kept: 1 hit before version 2, and gentle steering before
 * version 3.
 */
const VERSION = 4;
/** Where the tilt test kept its one setting. */
const OLD_FEEL_KEY = 'go-crew.feel';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const newPlayer = (picture: Picture): Player => ({
  picture,
  mode: 'easy',
  done: { truck: 0, plane: 0 },
  doneHard: { truck: 0, plane: 0 },
});
/** The levels that this child has finished in the mode they play in. */
export const doneBy = (player: Player): Done => (player.mode === 'hard' ? player.doneHard : player.done);

const isFeel = (v: unknown): v is Feel => typeof v === 'string' && Object.hasOwn(FEEL, v);
const isPicture = (v: unknown): v is Picture => typeof v === 'string' && Object.hasOwn(PICTURES, v);
const fields = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? { ...v } : {});

function readPlayer(value: unknown): Player | null {
  const { picture, mode, ...counts } = fields(value);
  if (!isPicture(picture)) return null;
  const player = newPlayer(picture);
  if (counts.stats) player.stats = readStats(counts.stats);
  player.mode = MODES.find((m) => m === mode) ?? 'easy';
  for (const part of ['done', 'doneHard'] as const)
    for (const id of SKIN_IDS) {
      const count = fields(counts[part])[id];
      if (Number.isInteger(count)) player[part][id] = Math.min(LEVELS, Math.max(0, count as number));
    }
  return player;
}

/** Reads the save on this device. Anything missing or damaged becomes its default, so the game always starts. */
export function load(store?: Store): Save {
  let raw: Record<string, unknown> = {};
  let oldFeel: unknown;
  try {
    store ??= localStorage;
    raw = fields(JSON.parse(store.getItem(KEY) ?? '{}'));
    oldFeel = store.getItem(OLD_FEEL_KEY);
  } catch {
    // The text is damaged or storage is refused.
  }
  const players: unknown[] = Array.isArray(raw.players) ? raw.players : [];
  const s = fields(raw.settings);
  configure(raw.options);
  const version = typeof raw.version === 'number' ? raw.version : 1;
  const hits = version < 2 && s.hits === 1 ? undefined : s.hits;
  const feel = version < 3 && s.feel === 'gentle' ? undefined : s.feel;
  return {
    players: [readPlayer(players[0]), readPlayer(players[1])],
    settings: {
      feel: isFeel(feel) ? feel : isFeel(oldFeel) && oldFeel !== 'gentle' ? oldFeel : 'medium',
      hits: HITS.find((h) => h === hits) ?? 3,
      timer: s.timer === true,
      sound: s.sound !== false,
      music: s.music !== false,
      walk: s.walk === 'thumb' ? 'thumb' : 'tap',
      seenSetup: s.seenSetup === true,
    },
  };
}

export function serialize(save: Save) {
  return JSON.stringify({ version: VERSION, options: prefs, ...save });
}
export const storageStatus = { message: '' };
export function store(save: Save, to?: Store): void {
  try {
    (to ?? localStorage).setItem(KEY, serialize(save));
    storageStatus.message = '';
    return;
  } catch {
    // A full photo album should never prevent the next level being saved.
    try {
      const players = save.players.map((p) => (p?.stats ? { ...p, stats: { ...p.stats, photos: [] } } : p));
      (to ?? localStorage).setItem(KEY, JSON.stringify({ version: VERSION, options: prefs, settings: save.settings, players }));
      storageStatus.message = 'Progress saved. Photos only last until you close the game. Save a backup to keep them.';
    } catch {
      storageStatus.message = 'This browser cannot save progress. Save a backup before closing the game.';
    }
  }
}
function validProgress(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const clean = fields(readStats(value));
  // A backup may use any property order or omit counters from a newer release.
  for (const [key, v] of Object.entries(value)) {
    if (key === 'favorite') {
      if (!clean.favorite || !v || typeof v !== 'object') return false;
      const expected = fields(clean.favorite);
      if (Object.entries(v).some(([k, x]) => JSON.stringify(x) !== JSON.stringify(expected[k]))) return false;
    } else if (JSON.stringify(clean[key]) !== JSON.stringify(v)) return false;
  }
  return true;
}
/** Allow legacy slots which predate hard mode or only contain progress for one vehicle. */
function validLevels(value: unknown) {
  const entries = Object.entries(fields(value));
  return (
    entries.length > 0 &&
    entries.every(
      ([skin, n]) => SKIN_IDS.some((id) => id === skin) && typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= LEVELS,
    )
  );
}
export function checkBackup(data: unknown) {
  const { version, players, settings } = fields(data);
  if (version !== VERSION || !Array.isArray(players) || players.length !== 2) return false;
  const s = fields(settings);
  if (
    !isFeel(s.feel) ||
    !HITS.some((n) => n === s.hits) ||
    !['tap', 'thumb'].some((v) => v === s.walk) ||
    ['timer', 'sound', 'music', 'seenSetup'].some((k) => typeof s[k] !== 'boolean')
  )
    return false;
  if (players[0] && players[0]?.picture === players[1]?.picture) return false;
  return players.every(
    (p) =>
      p === null ||
      (isPicture(p?.picture) &&
        MODES.includes(p.mode) &&
        validLevels(p.done) &&
        (p.doneHard === undefined || validLevels(p.doneHard)) &&
        (p.stats === undefined || validProgress(p.stats))),
  );
}

/** Records a finished level. Playing an old one again changes nothing. */
export function finish(player: Player, skin: SkinId, level: number): void {
  const done = doneBy(player);
  done[skin] = Math.max(done[skin], level);
}

export const isOpen = (player: Player, skin: SkinId, level: number): boolean => level <= doneBy(player)[skin] + 1;
