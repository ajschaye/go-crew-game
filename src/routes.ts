import type { StopKind } from './skins.ts';
import type { StepId } from './job.ts';
/** Level-specific extras. First calls stay short, later routes add physical checks. */
export const operations = [
  {},
  { fuel: true, stairs: true },
  { fuel: true, cargoDoor: true },
  { gate: true, stairs: true, fuel: true, cargoDoor: true, hydrant: true },
  { gate: true, fuel: true, cargoDoor: true, hydrant: true, parcel: true },
  { gate: true, fuel: true, cargoDoor: true, stairs: true, hydrant: true, parcel: true },
  { gate: true, fuel: true, cargoDoor: true, hydrant: true, parcel: true, guide: true },
  { gate: true, fuel: true, cargoDoor: true, stairs: true, hydrant: true, parcel: true, guide: true, escort: true },
  { gate: true, fuel: true, cargoDoor: true, stairs: true, hydrant: true, parcel: true, guide: true, escort: true, inspect: true },
  { gate: true, fuel: true, cargoDoor: true, stairs: true, hydrant: true, parcel: true, guide: true, escort: true, inspect: true },
] as const satisfies ReadonlyArray<
  Partial<Record<'stairs' | 'fuel' | 'gate' | 'cargoDoor' | 'hydrant' | 'parcel' | 'guide' | 'escort' | 'inspect', boolean>>
>;
type Rules = Partial<(typeof operations)[9]>;
export function assignments(level: number): Rules {
  return operations[level - 1] ?? {};
}
export const symbols: Record<StepId, string> = {
  open: '🚒',
  hose: '🌀',
  spray: '💦',
  tool: '✂️',
  door: '🚪',
  help: '🤝',
  seat: '🪑',
  aid: '🩹',
  tank: '🎒',
  bucket: '🪜',
  save: '🤝',
  off: '🚪',
  ramp: '⚙️',
  bags: '🧳',
  load: '🛒',
  on: '🧑‍✈️',
  close: '🔒',
};
export const tasks: Record<StopKind, string> = { fire: '💦', rescue: '🪜', crash: '✂️', airport: '🧳' };
export const demonstrations: Record<StepId, string> = {
  open: 'Tap the truck shutter to open it.',
  hose: 'Take the rolled hose.',
  spray: 'Hold your finger over a flame.',
  tool: 'Pick up the cutters.',
  door: 'Tap the car door to use the cutters.',
  help: 'Tap the passenger to help them out.',
  seat: 'Tap the seat behind the truck.',
  aid: 'Tap the red bag to give first aid.',
  tank: 'Put on the air pack.',
  bucket: 'Step into the bucket.',
  save: 'Help your passenger into the bucket.',
  off: 'Open the door above the stairs.',
  ramp: 'Turn on the belt.',
  bags: 'Find the bag for this cart.',
  load: 'Load the bags on the belt.',
  on: 'Wave the passengers onto the stairs.',
  close: 'Shut the aircraft door.',
};
