/** The rules of the test drive. No drawing and no page, so they can be tested alone. */

export const ROAD_HALF = 6;
export const TRUCK_HALF = 1;
export const CONE_HALF = 0.4;
const SPEED = 18;
const SIDE_SPEED = 11;
/** Tilt can call for a longer move at once than a push does, so it may go faster. */
const PLACE_SPEED = 17;
/** How hard the truck heads for the place that tilt asks for. */
const PLACE_PULL = 7;
/** How fast the truck's sideways speed catches up with the steering. Higher is snappier. */
const RESPONSE = 16;
const CONE_GAP = 26;
const CONE_COUNT = 6;
const EDGE = ROAD_HALF - TRUCK_HALF;

export type Cone = { x: number; z: number; hit: boolean };
export type Drive = { x: number; sideSpeed: number; distance: number; hits: number; cones: Cone[]; next: number };

/** A fixed left, right, middle pattern, so every try feels the same and the steering settings can be compared. */
const PATTERN = [-3, 3, 0, 4, -4, 1.5, -1.5];
const coneAt = (n: number): Cone => ({ x: PATTERN[n % PATTERN.length]!, z: (n + 2) * CONE_GAP, hit: false });

export const newDrive = (): Drive => ({
  x: 0, sideSpeed: 0, distance: 0, hits: 0, cones: Array.from({ length: CONE_COUNT }, (_, n) => coneAt(n)), next: CONE_COUNT,
});

/**
 * Steering from -1 (left) to 1 (right). Tilt sets a `place` across the road, so a level device always brings the truck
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
  d.distance += SPEED * dt;
  for (const cone of d.cones) {
    const near = Math.abs(cone.z - d.distance) < 2.2 && Math.abs(cone.x - d.x) < TRUCK_HALF + CONE_HALF;
    if (near && !cone.hit) {
      cone.hit = true;
      d.hits += 1;
    }
  }
  while (d.cones[0] && d.cones[0].z < d.distance - 12) {
    d.cones.shift();
    d.cones.push(coneAt(d.next++));
  }
}
