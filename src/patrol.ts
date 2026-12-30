import type { Weather } from './levels.ts';

export type Craft = 'boat' | 'helicopter';
export type Call = 'raft' | 'supply' | 'fire' | 'pet';
type Route = { title: string; weather: Weather; calls: [Call, Call, Call]; lanes: [number, number, number]; drift: number };
export const patrols: Route[] = [
  { title: 'First watch', weather: 'day', calls: ['raft', 'raft', 'raft'], lanes: [-4, 4, -2], drift: 0 },
  { title: 'Supply run', weather: 'dawn', calls: ['supply', 'raft', 'supply'], lanes: [3, -3, 4], drift: 0 },
  { title: 'Lost kittens', weather: 'day', calls: ['pet', 'raft', 'pet'], lanes: [-3, 4, -4], drift: 0.4 },
  { title: 'Pier fire', weather: 'sunset', calls: ['fire', 'fire', 'supply'], lanes: [4, -2, 3], drift: 0 },
  { title: 'Rough water', weather: 'rain', calls: ['raft', 'supply', 'raft'], lanes: [-3, 2, -4], drift: 0.85 },
  { title: 'Light the way', weather: 'night', calls: ['supply', 'pet', 'raft'], lanes: [4, -3, 2], drift: 0.6 },
  { title: 'Dock patrol', weather: 'dawn', calls: ['fire', 'supply', 'pet'], lanes: [-4, 4, -2], drift: 0.75 },
  { title: 'High tide', weather: 'rain', calls: ['pet', 'raft', 'supply'], lanes: [2, -3, 3], drift: 1.2 },
  { title: 'Sunset crossing', weather: 'sunset', calls: ['raft', 'fire', 'pet'], lanes: [-3, 4, -3], drift: 1.3 },
  { title: 'Midnight watch', weather: 'night', calls: ['fire', 'raft', 'supply'], lanes: [4, -3, 4], drift: 1.45 },
];
export const icons: Record<Call, string> = { raft: '🛟', supply: '📦', fire: '🔥', pet: '🐈' };
export const directions: Record<Call, string> = {
  raft: 'Reach the raft',
  supply: 'Find the dock',
  fire: 'Reach the fire',
  pet: 'Find the cat',
};
export function taskName(call: Call, heli: boolean) {
  if (call === 'fire') return heli ? 'Drop water' : 'Spray water';
  if (call === 'supply') return heli ? 'Lower supplies' : 'Send supplies';
  if (call === 'pet') return heli ? 'Lift the cat' : 'Save the cat';
  return heli ? 'Lower the winch' : 'Throw the ring';
}
export function heading(route: Route, leg: number, clock: number, heli: boolean) {
  const base = route.lanes[leg]!;
  const drift = route.calls[leg] === 'fire' || route.calls[leg] === 'supply' ? 0 : route.drift;
  const sign = heli && route !== patrols[0] ? -1 : 1;
  return sign * Math.min(4.5, Math.max(-4.5, base + Math.sin(clock * 1.25 + leg) * drift));
}
export function progressKey(craft: Craft, hard: boolean) {
  return craft === 'boat' ? (hard ? 'boatHard' : 'boatDone') : hard ? 'heliHard' : 'heliDone';
}
