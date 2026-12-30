import { type Mode, levelFor } from './levels.ts';
import type { Trip } from './crew.ts';
import { stopKind, type SkinId } from './skins.ts';
import { type Job } from './job.ts';
import { newDrive } from './drive.ts';
export function startDrive(skin: SkinId, level: number, mode: Mode, trip?: Trip) {
  const rules = levelFor(skin, mode, level);
  if (!trip) return newDrive(level, 1, rules);
  const free = trip.activity === 'tour';
  const d = newDrive(level, 1, {
    ...rules,
    weather: trip.weather,
    stops: trip.stops?.length ?? 1,
    tanks: free ? Infinity : 3,
    ...(free ? { crowd: 0.15, mix: { pull: 1 }, speed: 14 } : {}),
  });
  if (trip.activity === 'practice') d.phase = 'stopped';
  return d;
}
export const callFor = (skin: SkinId, level: number, leg: number, trip?: Trip) =>
  trip?.stops?.[leg - 1] ?? trip?.kind ?? stopKind(skin, level, leg);
export const rescueCount = (job: Job) =>
  job.kind === 'airport' ? Math.min(6, (job.steps[0]?.watch ?? 5) - 5) : job.kind === 'fire' ? 0 : 1;
export const tags = ['★', '♥', '▲'];
export const bagTag = (job: Job) => tags[(job.index + job.count) % tags.length]!;
