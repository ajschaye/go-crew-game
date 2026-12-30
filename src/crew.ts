import type { Feel } from './input/tilt.ts';
import type { Weather } from './levels.ts';
import type { Player } from './save.ts';
import type { SkinId, StopKind } from './skins.ts';

export const routes = {
  truck: [
    'Baker Street',
    'Market Square',
    'High Rise',
    'Park Avenue',
    'Midtown',
    'Night Shift',
    'River Road',
    'The Docks',
    'East Bridge',
    'City Lights',
  ],
  plane: [
    'Green Fields',
    'Wind Farm',
    'Blue Coast',
    'Palm Island',
    'Skyline',
    'Moon Bay',
    'Rain Valley',
    'Snow Peak',
    'Port City',
    'Star City',
  ],
};
export const stamps = {
  truck: ['🥐', '🚕', '🪜', '🌳', '🏙️', '🌙', '🌧️', '⚓', '🌉', '🏆'],
  plane: ['🌻', '🌬️', '🌊', '🏝️', '🏙️', '🌙', '🌧️', '🏔️', '🛳️', '🏆'],
};
export type Season = 'Summer' | 'Fall' | 'Winter' | 'Holiday';
export type Trip = {
  skin: SkinId;
  level: number;
  weather: Weather;
  season: Season;
  kind: StopKind;
  activity: 'tour' | 'practice' | 'custom' | 'team' | 'pet' | 'storm';
};
export type Stats = {
  missions: number;
  people: number;
  fires: number;
  flights: number;
  clean: number;
  night: number;
  sea: number;
  air: number;
  number: number;
  color: number;
  suit: number;
  feel?: Feel;
  photos: string[];
  favorite?: Trip;
};
export const blank = (): Stats => ({
  missions: 0,
  people: 0,
  fires: 0,
  flights: 0,
  clean: 0,
  night: 0,
  sea: 0,
  air: 0,
  number: 1,
  color: 0,
  suit: 0,
  photos: [],
});
export function readStats(value: unknown) {
  const stats = blank();
  if (!value || typeof value !== 'object') return stats;
  const raw = value as Record<string, unknown>;
  for (const key of Object.keys(stats) as (keyof Stats)[]) {
    if (key === 'feel' || key === 'photos' || key === 'favorite') continue;
    const n = raw[key];
    if (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
      stats[key] = Math.min(n, key === 'number' ? 99 : key === 'suit' || key === 'color' ? 3 : 999999);
  }
  if (raw.feel === 'gentle' || raw.feel === 'quick' || raw.feel === 'medium') stats.feel = raw.feel;
  if (Array.isArray(raw.photos))
    stats.photos = raw.photos
      .filter((p) => typeof p === 'string' && p.length < 70000 && /^data:image\/jpeg;base64,[\w+/=]+$/.test(p))
      .slice(0, 6);
  if (isTrip(raw.favorite)) {
    const { skin, level, weather, season, kind, activity } = raw.favorite;
    stats.favorite = { skin, level, weather, season, kind, activity };
  }
  return stats;
}
function isTrip(value: unknown): value is Trip {
  if (!value || typeof value !== 'object') return false;
  const { skin, level, weather, season, kind, activity } = value as Trip;
  return (
    Number.isInteger(level) &&
    level >= 1 &&
    level <= 10 &&
    ((skin === 'plane' && kind === 'airport') || (skin === 'truck' && ['crash', 'rescue', 'fire'].includes(kind))) &&
    ['day', 'night', 'sunset', 'dawn', 'rain'].includes(weather) &&
    ['Winter', 'Summer', 'Fall', 'Holiday'].includes(season) &&
    ['team', 'tour', 'custom'].includes(activity)
  );
}
export const profile = (player: Player) => (player.stats ??= blank());
export const uniforms = ['#edaa23', '#ea3942', '#249ad5', '#6b4cc9'];
export const liveries = ['#17417e', '#b91c37', '#068576', '#75399c'];
export const prefs = {
  touch: false,
  still: false,
  steady: false,
  assist: false,
  quality: 'Auto',
  voice: 1,
  music: 1,
  siren: 0.6,
  effects: 1,
};
export function configure(raw: unknown) {
  if (typeof raw !== 'object' || !raw) return;
  const obj = raw as Record<string, unknown>;
  for (const name of ['touch', 'still', 'steady', 'assist'] as const) prefs[name] = obj[name] === true;
  for (const name of ['voice', 'music', 'siren', 'effects'] as const) {
    const v = obj[name];
    if (typeof v === 'number' && v >= 0 && v <= 1) prefs[name] = v;
  }
  if (['Auto', 'Speed', 'Detail'].includes(String(obj.quality))) prefs.quality = String(obj.quality);
}
export const calm = () => prefs.still || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const kit = { wear: blank() };
