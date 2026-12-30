import type { Phrase } from './phrases.ts';

export const SKIN_IDS = ['truck', 'plane'] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export type StopKind = 'fire' | 'crash' | 'airport';
/** What is said and done at each kind of stop. Stage 3 replaces the single tap with a real scene. */
export const STOPS: Record<StopKind, { title: Phrase; act: Phrase }> = {
  fire: { title: 'Fire!', act: 'Put out the fire' },
  crash: { title: 'Car crash!', act: 'Help the people' },
  airport: { title: 'Airport', act: 'Let the people off' },
};

type Skin = { name: Phrase; miss: Phrase; collect: Phrase; tank: string; stops: StopKind[]; signal: 'siren' | 'chime' };

/** The words of each game. Its 3D shapes are under the same id in models.ts and scene.ts. */
export const SKINS: Record<SkinId, Skin> = {
  truck: { name: 'Fire Truck', miss: 'Miss the cars.', collect: 'Get the water!', tank: '💧', stops: ['fire', 'crash'], signal: 'siren' },
  plane: { name: 'Airplane', miss: 'Miss the planes.', collect: 'Get the fuel!', tank: '⛽', stops: ['airport'], signal: 'chime' },
};

/** The kind of stop at the end of a leg. Both numbers count from 1. */
export const stopKind = (skin: SkinId, level: number, leg: number): StopKind =>
  SKINS[skin].stops[(level + leg) % SKINS[skin].stops.length]!;

export { LEVELS } from './levels.ts';
