/** The rules of a drive. No drawing and no page, so they can be tested alone. */
import { LEVELS } from './skins.ts';

export const ROAD_HALF = 6;
export const TRUCK_HALF = 1;
export const CONE_HALF = 0.4;
const SIDE_SPEED = 11;
/** Tilt can call for a longer move at once than a push does, so it may go faster. */
const PLACE_SPEED = 17;
/** How hard the vehicle heads for the place that tilt asks for. */
const PLACE_PULL = 7;
/** How fast the sideways speed catches up with the steering. Higher is snappier. */
const RESPONSE = 16;
const EDGE = ROAD_HALF - TRUCK_HALF;

export type Cone = { x: number; z: number; hit: boolean };
export type Drive = {
  x: number; sideSpeed: number; distance: number; hits: number; time: number;
  speed: number; length: number; cones: Cone[];
};

/** Stage 2 replaces this pattern with real courses. */
const PATTERN = [-3, 3, 0, 4, -4, 1.5, -1.5];

/** A short stand-in course. Later levels are a little faster, longer and tighter. */
export function newDrive(level: number): Drive {
  const step = Math.min(LEVELS, Math.max(1, level)) - 1;
  const gap = 27 - step * 0.6;
  const cones = Array.from({ length: 8 + step }, (_, n) => ({
    x: PATTERN[(n + step) % PATTERN.length]!, z: (n + 2) * gap, hit: false,
  }));
  return {
    x: 0, sideSpeed: 0, distance: 0, hits: 0, time: 0,
    speed: 16 + step * 0.6, length: cones.at(-1)!.z + 30, cones,
  };
}

export const isFinished = (d: Drive): boolean => d.distance >= d.length;

/**
 * Steering from -1 (left) to 1 (right). Tilt sets a `place` across the road, so a level device always brings the vehicle
 * back to the middle. Touch and keys `push` it sideways for as long as they are held.
 */
export type Steer = { by: 'place' | 'push'; amount: number };

/** Moves the drive on by `dt` seconds. */
export function step(d: Drive, steer: Steer, dt: number): void {
  const wanted = steer.by === 'push'
    ? steer.amount * SIDE_SPEED
    : Math.max(-PLACE_SPEED, Math.min(PLACE_SPEED, (steer.amount * EDGE - d.x) * PLACE_PULL));
  d.sideSpeed += (wanted - d.sideSpeed) * (1 - Math.exp(-RESPONSE * dt));
  d.x += d.sideSpeed * dt;
  if (Math.abs(d.x) > EDGE) {
    d.x = Math.sign(d.x) * EDGE;
    d.sideSpeed = 0;
  }
  d.distance += d.speed * dt;
  d.time += dt;
  for (const cone of d.cones) {
    const near = Math.abs(cone.z - d.distance) < 2.2 && Math.abs(cone.x - d.x) < TRUCK_HALF + CONE_HALF;
    if (near && !cone.hit) {
      cone.hit = true;
      d.hits += 1;
    }
  }
}
