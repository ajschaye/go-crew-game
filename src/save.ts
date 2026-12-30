import { FEEL, type Feel } from './input/tilt.ts';
import { LEVELS, SKIN_IDS, type SkinId } from './skins.ts';

export const PICTURES = {
  dog: '🐶', cat: '🐱', dino: '🦖', lion: '🦁', star: '⭐', rocket: '🚀', helmet: '⛑️', rainbow: '🌈',
} as const;
export type Picture = keyof typeof PICTURES;

/** How many hits restart a level. 0 means never. */
export const HITS = [1, 3, 0] as const;
export type Hits = (typeof HITS)[number];

/** `done` counts the finished levels of each game. They are finished in order, so one number is enough. */
export type Player = { picture: Picture; done: Record<SkinId, number> };
export type Settings = { feel: Feel; hits: Hits; timer: boolean; sound: boolean };
export type Save = { players: [Player | null, Player | null]; settings: Settings };

const KEY = 'go-crew.save';
/**
 * Older saves hold defaults that nobody chose, so those are not kept: 1 hit before version 2, and gentle steering before
 * version 3.
 */
const VERSION = 3;
/** Where the tilt test kept its one setting. */
const OLD_FEEL_KEY = 'go-crew.feel';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const newPlayer = (picture: Picture): Player => ({ picture, done: { truck: 0, plane: 0 } });

const isFeel = (v: unknown): v is Feel => typeof v === 'string' && Object.hasOwn(FEEL, v);
const isPicture = (v: unknown): v is Picture => typeof v === 'string' && Object.hasOwn(PICTURES, v);
const fields = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? { ...v } : {});

function readPlayer(value: unknown): Player | null {
  const { picture, done } = fields(value);
  if (!isPicture(picture)) return null;
  const player = newPlayer(picture);
  for (const id of SKIN_IDS) {
    const count = fields(done)[id];
    if (Number.isInteger(count)) player.done[id] = Math.min(LEVELS, Math.max(0, count as number));
  }
  return player;
}

/** Reads the save on this device. Anything missing or damaged becomes its default, so the game always starts. */
export function load(store: Store = localStorage): Save {
  let raw: Record<string, unknown> = {};
  let oldFeel: unknown;
  try {
    raw = fields(JSON.parse(store.getItem(KEY) ?? '{}'));
    oldFeel = store.getItem(OLD_FEEL_KEY);
  } catch {
    // The text is damaged or storage is refused.
  }
  const players: unknown[] = Array.isArray(raw.players) ? raw.players : [];
  const s = fields(raw.settings);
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
    },
  };
}

export function store(save: Save, to: Store = localStorage): void {
  try {
    to.setItem(KEY, JSON.stringify({ version: VERSION, ...save }));
  } catch {
    // Private browsing can refuse. Progress then lasts until the page closes.
  }
}

/** Records a finished level. Playing an old one again changes nothing. */
export function finish(player: Player, skin: SkinId, level: number): void {
  player.done[skin] = Math.max(player.done[skin], level);
}

export const isOpen = (player: Player, skin: SkinId, level: number): boolean => level <= player.done[skin] + 1;
