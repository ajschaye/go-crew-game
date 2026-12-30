import type { Word } from './phrases.ts';

export const SKIN_IDS = ['truck', 'plane'] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export type StopKind = 'fire' | 'crash' | 'rescue' | 'airport';
/** What is said when the crew arrives. */
export const STOPS: Record<StopKind, Word> = { fire: 'Fire!', crash: 'Car crash!', rescue: 'Rescue!', airport: 'Airport' };

type Skin = { name: Word; control: Word; miss: Word; collect: Word; tank: string; stops: StopKind[] };

/** The words of each game. Its 3D shapes are under the same id in models.ts and scene.ts. */
export const SKINS: Record<SkinId, Skin> = {
  truck: { name: 'Fire Truck', control: 'Control Firefighter', miss: 'Miss the cars.', collect: 'Get the water!', tank: '💧', stops: ['crash', 'rescue', 'fire'] },
  plane: { name: 'Airplane', control: 'Control Crew', miss: 'Miss the planes.', collect: 'Get the fuel!', tank: '⛽', stops: ['airport'] },
};

/** The kind of stop at the end of a leg. Both numbers count from 1. */
export const stopKind = (skin: SkinId, level: number, leg: number): StopKind =>
  SKINS[skin].stops[(level + leg) % SKINS[skin].stops.length]!;

export { LEVELS } from './levels.ts';
